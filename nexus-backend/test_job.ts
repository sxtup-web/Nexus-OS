import axios from 'axios';

async function run() {
  try {
    const API = 'http://localhost:4000/api';
    
    // Login
    let token = '';
    try {
      const res = await axios.post(`${API}/auth/login`, { email: 'admin@nexus.local', password: 'admin123' });
      token = res.data.token;
    } catch (e: any) {
      // Register if it fails
      const res = await axios.post(`${API}/auth/register`, { email: 'admin@nexus.local', password: 'admin123' });
      token = res.data.token;
    }

    const headers = { Authorization: `Bearer ${token}` };

    // Create Workspace
    const wsRes = await axios.post(`${API}/workspaces`, { name: 'PVS Workspace' }, { headers });
    const workspaceId = wsRes.data.id;

    // Create Project
    const projRes = await axios.post(`${API}/projects`, { name: 'Benchmark Project', workspaceId }, { headers });
    const projectId = projRes.data.id;

    console.log('Project created:', projectId);

    // Create Execution (Podcast Benchmark: Steve Jobs MIT)
    // Using a shorter clip for speed if possible, but let's use the one requested or a generic short one.
    // The user suggested https://www.youtube.com/watch?v=M576WlNmXy8
    const execRes = await axios.post(`${API}/executions`, {
      projectId,
      url: 'https://www.youtube.com/watch?v=M576WlNmXy8',
      niche: 'business and technology',
      num_clips: 1, // Start with 1 to test baseline
      min_duration: 30,
      max_duration: 60
    }, { headers });

    console.log('Execution triggered:', execRes.data);
    
  } catch (error: any) {
    console.error('Error:', error.response?.data || error.message);
  }
}

run();
