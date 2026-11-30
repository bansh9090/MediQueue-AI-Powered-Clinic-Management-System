const OpenAI = require('openai');

let openaiClient = null;

if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim() !== '') {
  openaiClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

const getOpenAIClient = () => {
  return openaiClient;
};

module.exports = {
  getOpenAIClient,
};
