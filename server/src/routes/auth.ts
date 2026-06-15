import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { config } from '../config';

export const authRoutes = Router();

authRoutes.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, role } = req.body;
    if (!username || !email) {
      res.status(400).json({ error: 'Username and email are required' });
      return;
    }

    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      res.status(409).json({ error: 'Username or email already exists' });
      return;
    }

    const user = await User.create({ username, email, role: role || 'developer' });
    const token = jwt.sign(
      { id: user._id.toString(), username: user.username, role: user.role },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.status(201).json({ user: { id: user._id, username: user.username, role: user.role }, token });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

authRoutes.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, email } = req.body;
    if (!username && !email) {
      res.status(400).json({ error: 'Username or email required' });
      return;
    }

    const query = username ? { username } : { email };
    const user = await User.findOne(query);
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    const token = jwt.sign(
      { id: user._id.toString(), username: user.username, role: user.role },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.json({ user: { id: user._id, username: user.username, role: user.role }, token });
  } catch (err) {
    res.status(500).json({ error: 'Login failed' });
  }
});
