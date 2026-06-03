const XLSX = require('xlsx');
const Agent = require('../models/Agent');
const List = require('../models/List');
const mongoose = require('mongoose');

exports.uploadAndDistribute = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload a file' });

    const allowed = ['.csv', '.xlsx', '.xls'];
    const ext = '.' + req.file.originalname.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) return res.status(400).json({ message: 'Only CSV, XLSX, and XLS files are allowed' });

    const agents = await Agent.find();
    if (agents.length === 0) return res.status(400).json({ message: 'No agents found. Please add agents first.' });

    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

    if (!data || data.length === 0) return res.status(400).json({ message: 'File is empty or could not be parsed' });

    const rows = data.map((row) => {
      const keys = Object.keys(row);
      return {
        firstName: String(row[keys[0]] || '').trim(),
        phone: String(row[keys[1]] || '').trim(),
        notes: String(row[keys[2]] || '').trim(),
      };
    });

    const validRows = rows.filter((r) => r.firstName && r.phone);
    if (validRows.length === 0) return res.status(400).json({ message: 'No valid rows found' });

    const batchId = new mongoose.Types.ObjectId();
    const totalAgents = agents.length;
    const base = Math.floor(validRows.length / totalAgents);
    const extra = validRows.length % totalAgents;

    let idx = 0;
    const distribution = [];

    for (let i = 0; i < totalAgents; i++) {
      const count = base + (i < extra ? 1 : 0);
      const items = [];
      for (let j = 0; j < count; j++) {
        const r = validRows[idx++];
        items.push({ agent: agents[i]._id, firstName: r.firstName, phone: r.phone, notes: r.notes, batchId });
      }
      distribution.push({ agent: agents[i], items });
    }

    await List.insertMany(distribution.flatMap((d) => d.items));

    const result = await Promise.all(
      distribution.map(async (d) => {
        const items = await List.find({ agent: d.agent._id, batchId }).select('-__v');
        return { agent: { id: d.agent._id, name: d.agent.name, email: d.agent.email }, count: items.length, items };
      })
    );

    res.json({ message: 'File uploaded and distributed successfully', distribution: result });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error while processing file' });
  }
};

exports.getDistributedLists = async (req, res) => {
  try {
    const batches = await List.distinct('batchId');
    if (batches.length === 0) return res.json([]);

    const latestBatchId = batches[batches.length - 1];
    const lists = await List.find({ batchId: latestBatchId }).populate('agent', 'name email').sort({ agent: 1 }).lean();

    const grouped = {};
    for (const item of lists) {
      const id = item.agent._id.toString();
      if (!grouped[id]) grouped[id] = { agent: item.agent, items: [] };
      grouped[id].items.push({ firstName: item.firstName, phone: item.phone, notes: item.notes });
    }

    res.json(Object.values(grouped));
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};
