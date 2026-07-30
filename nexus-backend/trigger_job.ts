import { prisma } from './src/db/client.ts';
import { executionQueue } from './src/queue/index.ts';

async function run() {
  try {
    // Create a workspace
    const workspace = await prisma.workspace.create({ data: { name: 'PVS Workspace' } });
    
    // Create a project
    const project = await prisma.project.create({ data: { name: 'Benchmark Project', workspaceId: workspace.id } });
    
    // Create an execution
    const execution = await prisma.execution.create({
      data: {
        projectId: project.id,
        status: 'PENDING',
        niche: 'business and technology',
        stage: 'INIT'
      }
    });
    
    console.log('Execution created in DB:', execution.id);

    // Enqueue job for BullMQ worker
    const job = await executionQueue.add('process-video', {
      type: 'PROCESS_VIDEO',
      executionId: execution.id,
      data: { 
        url: 'https://www.youtube.com/watch?v=kYfNvmF0Bqw', 
        niche: 'business and technology', 
        num_clips: 1, // Only 1 clip for baseline speed
        min_duration: 30,
        max_duration: 60
      },
    }, {
      attempts: 1,
      removeOnComplete: false,
      removeOnFail: false
    });

    console.log('Job enqueued in BullMQ:', job.id);
    
    process.exit(0);
  } catch (error: any) {
    console.error('Error:', error);
    process.exit(1);
  }
}

run();
