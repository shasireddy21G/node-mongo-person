const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Root route
app.get('/', (req, res) => {
  res.send('Node + MongoDB Person API is running');
});

// MongoDB connection: prefer `process.env.MONGO_URI` for credentials.
// Attempt to connect to MongoDB but keep a short timeout so the server
// doesn't hang indefinitely if the DB is unreachable.
const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://personuser:person123@cluster0.mongodb.net/peopleDB?retryWrites=true&w=majority';
mongoose.connect(MONGO_URI, {
  // Fail fast if a server can't be selected in this time (ms)
  serverSelectionTimeoutMS: 5000,
  // How long to wait for initial connection (ms)
  connectTimeoutMS: 10000
})
.then(() => {
  dbConnected = true;
  console.log('✅ MongoDB Connected');
})
.catch(err => {
  dbConnected = false;
  console.error('❌ MongoDB Error (will keep running):', err);
});

// Track DB state and provide an in-memory fallback for testing when DB is down
let dbConnected = false;
const inMemoryPeople = [];

// Schema
const PersonSchema = new mongoose.Schema({
  name: String,
  age: Number,
  gender: String,
  mobile: String
});

const Person = mongoose.model('Person', PersonSchema);

// GET
app.get('/person', async (req, res) => {
  try {
    if (dbConnected) {
      const people = await Person.find();
      res.json(people);
    } else {
      res.json(inMemoryPeople);
    }
  } catch (err) {
    console.error('GET /person error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST
app.post('/person', async (req, res) => {
  try {
    if (dbConnected) {
      const person = new Person(req.body);
      await person.save();
      res.json({ message: 'Person added successfully' });
    } else {
      const fallback = Object.assign({ _id: Date.now().toString() }, req.body);
      inMemoryPeople.push(fallback);
      res.json({ message: 'Person added to in-memory store', person: fallback });
    }
  } catch (err) {
    console.error('POST /person error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT
app.put('/person/:id', async (req, res) => {
  try {
    if (dbConnected) {
      await Person.findByIdAndUpdate(req.params.id, req.body);
      res.json({ message: 'Person updated successfully' });
    } else {
      const idx = inMemoryPeople.findIndex(p => String(p._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Not found in in-memory store' });
      inMemoryPeople[idx] = Object.assign({}, inMemoryPeople[idx], req.body);
      res.json({ message: 'Person updated in in-memory store', person: inMemoryPeople[idx] });
    }
  } catch (err) {
    console.error('PUT /person/:id error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE
app.delete('/person/:id', async (req, res) => {
  try {
    if (dbConnected) {
      await Person.findByIdAndDelete(req.params.id);
      res.json({ message: 'Person deleted successfully' });
    } else {
      const idx = inMemoryPeople.findIndex(p => String(p._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Not found in in-memory store' });
      inMemoryPeople.splice(idx, 1);
      res.json({ message: 'Person deleted from in-memory store' });
    }
  } catch (err) {
    console.error('DELETE /person/:id error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});