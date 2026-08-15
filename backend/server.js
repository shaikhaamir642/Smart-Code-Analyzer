const express = require('express');
const cors = require('cors');
require('dotenv').config(); 
const { GoogleGenerativeAI } = require('@google/generative-ai');
const mongoose = require('mongoose'); // <-- NEW: Importing Mongoose

const app = express();
const PORT = 5001;

app.use(cors()); 
app.use(express.json()); 

// --- MONGODB CONNECTION ---
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB successfully!'))
  .catch((err) => console.error('❌ MongoDB connection error:', err));

const reviewSchema = new mongoose.Schema({
    code: String,
    language: String,
    feedback: String,
    createdAt: { type: Date, default: Date.now }
});

const Review = mongoose.model('Review', reviewSchema);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// --- FETCH HISTORY ROUTE ---
app.get('/api/history', async (req, res) => {
    try {
        // Fetch all reviews, sort by newest first (-1), and limit to the last 20 to prevent lag
        const history = await Review.find().sort({ createdAt: -1 }).limit(20);
        res.json({ success: true, data: history });
    } catch (error) {
        console.error("Error fetching history:", error);
        res.status(500).json({ success: false, message: "Failed to fetch database history." });
    }
});

app.post('/api/analyze', async (req, res) => {
    const { code, language } = req.body;
    
    console.log(`[SERVER] Analyzing ${language} code with AI...`);

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        const prompt = `
        You are a strict, expert technical interviewer. Review the following ${language} code.
        Do not write a conversational introduction. Format your response clearly in Markdown.
        
        Provide the following:
        1. **Time and Space Complexity (Big O):** State it clearly.
        2. **Edge Cases:** Identify one or two edge cases the code might fail on.
        3. **Optimization:** Suggest one concrete way to improve the algorithm or syntax.

        Here is the code:
        \n\n${code}
        `;

        const result = await model.generateContent(prompt);
        const aiResponse = result.response.text();

        const newReview = new Review({
            code: code,
            language: language,
            feedback: aiResponse
        });

        await newReview.save();
        console.log('💾 Code review securely saved to database!');

        res.json({
            success: true,
            feedback: aiResponse
        });

    } catch (error) {
        console.error("AI API Error:", error);
        
        if (error.status === 503 || (error.message && error.message.includes('503'))) {
            return res.status(503).json({ 
                success: false, 
                feedback: "Google's AI servers are currently overloaded. Please wait a moment and try again." 
            });
        }

        res.status(500).json({ 
            success: false, 
            feedback: "Error: Failed to analyze code. Check your API key and server logs." 
        });
    }
});

app.delete('/api/history/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deletedSnippet = await Review.findByIdAndDelete(id); 
    
    if (!deletedSnippet) {
      return res.status(404).json({ success: false, error: 'Snippet not found' });
    }

    res.json({ success: true, message: 'Snippet deleted successfully' });
  } catch (error) {
    console.error("Delete Error:", error); 
    res.status(500).json({ success: false, error: 'Failed to delete snippet from MongoDB' });
  }
});

app.listen(PORT, () => {
    console.log(`🚀 Server listening on http://localhost:${PORT}`);
});