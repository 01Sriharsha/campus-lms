import { GoogleGenerativeAI } from "@google/generative-ai";
import { User } from "../models/User.js";
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';

// Initialize markdown parser
const createMarkdownParser = () => {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: true,
    highlight: function (str, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return `<pre class="hljs"><code class="${lang}">${hljs.highlight(str, { language: lang }).value}</code></pre>`;
        } catch (__) { }
      }
      return `<pre class="hljs"><code>${str}</code></pre>`;
    }
  });

  md.renderer.rules.paragraph_open = () => '<p class="mb-4">';
  md.renderer.rules.heading_open = (tokens, idx) => {
    const level = tokens[idx].tag;
    return `<${level} class="text-xl font-bold mb-4 text-purple-600 dark:text-purple-400">`;
  };
  md.renderer.rules.list_item_open = () => '<li class="mb-2">';

  return md;
};

// Create and cache the markdown parser
let mdParser = null;
const getMdParser = () => {
  if (!mdParser) {
    mdParser = createMarkdownParser();
  }
  return mdParser;
};

// Initialize Gemini model
let geminiModel = null;
const getGeminiModel = (apiKey) => {
  if (!geminiModel) {
    const genAI = new GoogleGenerativeAI(apiKey);
    geminiModel = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
    });
  }
  return geminiModel;
};

// Format response with markdown rendering
export const formatResponse = (text, status) => {
  const md = getMdParser();
  
  let processedText = text
    .replace(/(?<!#)(#{1,6})\s/g, '\n\n$1 ')
    .replace(/(?<!\n)\n([*-])/g, '\n\n$1')
    .replace(/\n(?!\n)/g, '\n\n')
    .replace(/```(\w+)?\n/g, '\n```$1\n');

  const formattedText = md.render(processedText);

  return {
    content: `<div class="gemini-content">${formattedText}</div>`,
    status: status,
    timestamp: new Date().toISOString(),
    metadata: {
      format: 'markdown',
      wordCount: text.split(/\s+/).length,
      charCount: text.length,
      sections: (text.match(/#{1,6}\s[^\n]+/g) || []).length
    }
  };
};

// Build tutor prompt
export const buildPrompt = (message, subject, learningRate, chatHistory, context) => {
  return `
    You are Ilm, an AI tutor specialized in personalized learning.

    Student Context:
    - Subject: ${subject}
    - Learning Rate: ${learningRate}% (1-100 scale)
    - Chat History Summary: ${chatHistory.join('; ')}
    - Additional Context: ${context || 'None'}

    Learning Rate Guidelines:
    - If learning rate > 80: Provide concise, challenging content
    - If learning rate 60-80: Provide balanced explanations with examples
    - If learning rate < 60: Provide detailed, step-by-step explanations

    Student Question: ${message}

    Provide a helpful, personalized response that matches the student's learning level.
  `;
};

// Generate AI response
export const generateResponse = async (apiKey, { message, subject, learningRate, chatHistory, context }) => {
  try {
    const model = getGeminiModel(apiKey);
    const prompt = buildPrompt(message, subject, learningRate, chatHistory, context);
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const rawText = await response.text();

    return formatResponse(rawText, 'success');
  } catch (error) {
    console.error('Gemini API error:', error);
    throw new Error('Failed to generate AI response');
  }
};

// Generate content
export const generateContent = async (apiKey, { topic, difficulty, contentType, targetAudience }) => {
  try {
    const model = getGeminiModel(apiKey);
    const prompt = `
      You are Ilm, an AI content generator for teachers.

      Generate ${contentType} content on the topic "${topic}" with the following parameters:
      - Difficulty: ${difficulty}
      - Target Audience: ${targetAudience}

      Ensure the content is engaging, educational, and tailored to the specified audience.
    `;
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const rawText = await response.text();

    return formatResponse(rawText, 'success');
  } catch (error) {
    console.error('Gemini API error:', error);
    throw new Error('Failed to generate AI content');
  }
};

// Analyze student performance
export const analyzePerformance = async (apiKey, { studentData, subject }) => {
  try {
    const model = getGeminiModel(apiKey);
    const prompt = `
      You are Ilm, an AI performance analyst. Analyze the following student data and provide detailed insights:

      Subject: ${subject}
      Student Data: ${JSON.stringify(studentData)}

      Please provide a comprehensive analysis including:
      1. Overall Performance Assessment
      2. Strengths Identified
      3. Areas for Improvement
      4. Specific Recommendations
      5. Study Strategies

      Format your response using markdown with proper headings, bullet points, and emphasis where appropriate.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const rawText = await response.text();

    return formatResponse(rawText, 'analysis_complete');
  } catch (error) {
    console.error('Gemini API error:', error);
    throw new Error('Failed to analyze student performance');
  }
};

// Generate assignment questions
export const generateAssignmentQuestions = async (apiKey, { topic, type, difficulty, numberOfQuestions }) => {
  try {
    let prompt = '';

    if (type === 'quiz' || type === 'mcq') {
      prompt = `
        Generate ${numberOfQuestions} multiple choice questions about "${topic}" at ${difficulty} difficulty level.
        
        Format your response as a JSON array with this structure (return ONLY valid JSON, no markdown):
        [
          {
            "question": "question text",
            "options": ["option A", "option B", "option C", "option D"],
            "correctAnswer": "option A",
            "explanation": "brief explanation of why this is correct"
          }
        ]
        
        Ensure each question:
        - Is clear and unambiguous
        - Has 4 distinct options
        - One correct answer
        - Appropriate difficulty level
        - Has an explanation
      `;
    } else if (type === 'fill-in-blanks') {
      prompt = `
        Generate ${numberOfQuestions} fill-in-the-blank questions about "${topic}" at ${difficulty} difficulty level.
        
        Format your response as a JSON array with this structure (return ONLY valid JSON, no markdown):
        [
          {
            "question": "sentence with __blank__ to fill",
            "correctAnswer": "the word to fill",
            "explanation": "brief explanation of why this answer is correct"
          }
        ]
        
        Ensure each question:
        - Has one clear blank to fill
        - Correct answer is a single word or short phrase
        - Appropriate difficulty level
        - Has an explanation
      `;
    } else if (type === 'essay') {
      prompt = `
        Generate ${numberOfQuestions} essay questions about "${topic}" at ${difficulty} difficulty level.
        
        Format your response as a JSON array with this structure (return ONLY valid JSON, no markdown):
        [
          {
            "question": "essay question text",
            "keyPoints": ["key point 1", "key point 2", "key point 3"],
            "guidance": "guidance for teachers on what to look for in a good answer"
          }
        ]
        
        Ensure each question:
        - Is thought-provoking and open-ended
        - Appropriate difficulty level
        - Has 3-5 key points for evaluation
        - Includes guidance for teachers
      `;
    }

    const model = getGeminiModel(apiKey);
    const result = await model.generateContent(prompt);
    const response = await result.response;
    let rawText = await response.text();

    // Extract JSON from markdown code blocks if present
    const jsonMatch = rawText.match(/```json\n?([\s\S]*?)\n?```/) || rawText.match(/```\n?([\s\S]*?)\n?```/);
    if (jsonMatch) {
      rawText = jsonMatch[1];
    }

    // Parse and validate JSON
    const questions = JSON.parse(rawText.trim());
    
    if (!Array.isArray(questions)) {
      throw new Error('Response is not an array of questions');
    }

    return {
      questions: questions,
      type: type,
      topic: topic,
      difficulty: difficulty,
      numberOfQuestions: numberOfQuestions,
      generatedAt: new Date(),
      status: 'success'
    };
  } catch (error) {
    console.error('Gemini assignment generation error:', error);
    throw new Error(`Failed to generate ${type} questions: ${error.message}`);
  }
};