import axios from 'axios';

async function testIntent() {
  const url = 'http://localhost:8002/parse-intent'; // Brain service on host port 8002

  const prompts = [
    "Saca 3 clips sobre IA de este vídeo: https://youtube.com/watch?v=123",
    "Hazme unos vídeos chulos.", // Ambigous, no URL
    "Quiero 5 clips cortos para TikTok enfocados en motivación. Usa esta url https://www.youtube.com/watch?v=kYfNvmF0Bqw"
  ];

  for (const prompt of prompts) {
    console.log(`\n\n[Testing Prompt] "${prompt}"`);
    try {
      const response = await axios.post(url, { intent: prompt });
      console.log(JSON.stringify(response.data, null, 2));
    } catch (e) {
      console.error("Error connecting to Brain:", e.message);
    }
  }
}

testIntent();
