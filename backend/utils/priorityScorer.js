// utils/priorityScorer.js
import natural from 'natural';
import Sentiment from 'sentiment';

const { WordTokenizer } = natural;
const tokenizer = new WordTokenizer();
const sentimentAnalyzer = new Sentiment();

// Enhanced configuration
const PRIORITY_CONFIG = {
  keywords: {
    urgent: 10, emergency: 10, asap: 8,
    problem: 7, issue: 6, help: 6,
    refund: 8, broken: 7, disappointed: 6,
    angry: 7, frustrated: 6, complaint: 7,
    terrible: 8, horrible: 7, bad: 5,
    'not working': 6, 'fix this': 5,
    'critical': 9, 'immediately': 7
  },
  
  sentimentScores: {
    positive: 1,    // Happy messages get lowest priority
    neutral: 2,     // Neutral baseline
    negative: 9     // Negative messages get boost
  },
  
  thresholds: {
    high: 14,
    medium: 8
  }
};

// Robust sentiment analysis with proper fallback
const analyzeSentiment = (text) => {
  try {
    const result = sentimentAnalyzer.analyze(text);
    return {
      score: result.score,
      comparative: result.comparative,
      tokens: result.tokens,
      words: result.words,
      positive: result.positive,
      negative: result.negative
    };
  } catch (error) {
    console.warn('Sentiment analysis failed, using fallback:', error.message);
    
    // Enhanced fallback
    const negativeWords = ['terrible', 'horrible', 'bad', 'angry', 'broken', 'frustrated'];
    const positiveWords = ['happy', 'good', 'great', 'excellent', 'thanks'];
    
    const tokens = text.toLowerCase().split(/\s+/);
    const negative = tokens.filter(word => negativeWords.includes(word));
    const positive = tokens.filter(word => positiveWords.includes(word));
    
    return {
      score: negative.length - positive.length,
      comparative: tokens.length > 0 ? (negative.length - positive.length) / tokens.length : 0,
      tokens,
      words: [...negative, ...positive],
      positive,
      negative
    };
  }
};

export const calculatePriorityScore = (messageText) => {
  // Enhanced input validation
  if (!messageText?.trim()) {
    return {
      score: 0,
      priorityLevel: 'low',
      components: { error: 'Empty or invalid message' }
    };
  }

  // 1. Keyword analysis with multi-word support
  const text = messageText.toLowerCase();
  let keywordScore = 0;
  const foundKeywords = [];
  
  // Check single-word keywords
  const tokens = tokenizer.tokenize(text) || [];
  tokens.forEach(token => {
    if (PRIORITY_CONFIG.keywords[token]) {
      keywordScore += PRIORITY_CONFIG.keywords[token];
      foundKeywords.push(token);
    }
  });
  
  // Check multi-word phrases
  Object.keys(PRIORITY_CONFIG.keywords).forEach(phrase => {
    if (phrase.includes(' ') && text.includes(phrase)) {
      keywordScore += PRIORITY_CONFIG.keywords[phrase];
      foundKeywords.push(phrase);
    }
  });

  // 2. Sentiment analysis
  const sentimentResult = analyzeSentiment(messageText);
  let sentimentScore;
  
  if (sentimentResult.comparative < -0.1) {  // More sensitive negative detection
    sentimentScore = PRIORITY_CONFIG.sentimentScores.negative;
  } else if (sentimentResult.comparative > 0.1) {
    sentimentScore = PRIORITY_CONFIG.sentimentScores.positive;
  } else {
    sentimentScore = PRIORITY_CONFIG.sentimentScores.neutral;
  }

  // 3. Calculate total score (with bonus for multiple keywords)
  const keywordMultiplier = foundKeywords.length > 1 ? 1.2 : 1;
  const totalScore = Math.round(keywordScore * keywordMultiplier + sentimentScore);

  // 4. Determine priority level with hysteresis
  let priorityLevel;
  if (totalScore >= PRIORITY_CONFIG.thresholds.high + 2) { // +2 buffer zone
    priorityLevel = 'high';
  } else if (totalScore >= PRIORITY_CONFIG.thresholds.medium + 1) {
    priorityLevel = 'medium';
  } else {
    priorityLevel = 'low';
  }

  return {
    score: totalScore,
    priorityLevel,
    components: {
      keywordScore,
      sentimentScore,
      foundKeywords,
      sentimentAnalysis: sentimentResult,
      multiplierApplied: keywordMultiplier
    }
  };
};