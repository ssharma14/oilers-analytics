import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { askGraph } from '../rag/graph';

const router = Router();
const MAX_QUESTION_LENGTH = 300;

const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // limit each IP to 10 requests per windowMs
  standardHeaders: 'draft-7', // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: 'Too many requests from this IP, please try again after a minute.',
});

router.post('/', limiter, async (req, res) => {
  const { question } = req.body;
  if (!question || typeof question !== 'string' || question.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({ error: 'Invalid question. Please provide a non-empty string with a maximum length of 300 characters.' });
  }

  if (!process.env.QDRANT_URL || !process.env.GROQ_API_KEY) {
    res.status(503).json({ error: 'Ask is unavailable right now' });
    return;
  }

  try {
    const answer = await askGraph.invoke({ question });
    res.json(answer);
  } catch (error) {
    console.error('Error processing the question:', error);
    res.status(500).json({ error: 'An error occurred while processing your request.' });
  }
});

export default router;