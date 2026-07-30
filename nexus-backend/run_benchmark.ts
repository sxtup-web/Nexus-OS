import { prisma } from './src/db/client.ts';
import { executionQueue } from './src/queue/index.ts';

const BENCHMARKS = {
  long: 'https://www.youtube.com/watch?v=M576WlNmXy8',
  tech: 'https://www.youtube.com/watch?v=FjHGZj2IjA',
  short: 'https://www.youtube.com/watch?v=kYfNvmF0Bqw'
};

async function wait(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  const type = process.argv[2] || 'short';
  const url = (BENCHMARKS as any)[type];
  
  if (!url) {
    console.error(`Invalid benchmark type. Choose from: ${Object.keys(BENCHMARKS).join(', ')}`);
    process.exit(1);
  }

  try {
    const workspace = await prisma.workspace.create({ data: { name: 'PVS Workspace' } });
    const project = await prisma.project.create({ data: { name: 'Benchmark Project', workspaceId: workspace.id } });
    
    const execution = await prisma.execution.create({
      data: {
        projectId: project.id,
        status: 'PENDING',
        niche: 'technology',
        stage: 'INIT'
      }
    });
    
    console.log(`[Benchmark] Starting "${type}" benchmark (${url})`);
    console.log(`[Benchmark] Execution ID: ${execution.id}`);

    await executionQueue.add('process-video', {
      type: 'PROCESS_VIDEO',
      executionId: execution.id,
      data: { url, niche: 'technology', num_clips: 3, min_duration: 30, max_duration: 60 },
    }, { attempts: 1 });

    console.log('[Benchmark] Waiting for pipeline to complete...');
    
    let isComplete = false;
    let lastStatus = '';
    while (!isComplete) {
      await wait(5000);
      const ex = await prisma.execution.findUnique({ where: { id: execution.id }, include: { clips: true }});
      if (!ex) break;
      
      if (ex.status !== lastStatus) {
        console.log(`[Benchmark] Status: ${ex.status} (Stage: ${ex.stage})`);
        lastStatus = ex.status;
      }
      
      if (ex.status === 'COMPLETED' || ex.status === 'FAILED') {
        isComplete = true;
        
        console.log(`\n\n--- BENCHMARK RESULTS ---`);
        console.log(`Status: ${ex.status}`);
        
        if (ex.status === 'COMPLETED') {
          const logs = ex.logs as any;
          console.log(`\n[ METRICS ]`);
          console.log(JSON.stringify(logs?.metrics, null, 2));
          
          if (ex.clips.length > 0) {
             const clip = ex.clips[0];
             console.log(`\n[ CLIP DATA ]`);
             console.log(`Path: ${clip.filePath}`);
             console.log(`Viral Score: ${clip.viralScore}`);
          }
          
          console.log(`\n[ MANUAL VALIDATION CHECKLIST FOR PRODUCT_VALIDATION.md ]`);
          console.log(`- [ ] El clip se reproduce correctamente (Path: ${ex.clips[0]?.filePath})`);
          console.log(`- [ ] El audio está sincronizado`);
          console.log(`- [ ] El vídeo no presenta corrupción`);
          console.log(`- [ ] El subtítulo es legible (hardcoded via prep?) -> *No tenemos subtítulos en imagen por ahora (Prep V2 es clean audio only)*, pero validar la transcripción.`);
          console.log(`- [ ] El resultado tiene sentido desde el punto de vista del usuario (Hook: ${JSON.stringify(ex.clips[0]?.hooks, null, 2)})`);
          console.log(`\nPor favor, actualiza PRODUCT_VALIDATION.md con estos resultados.`);
        } else {
          console.log(`Error Logs: ${JSON.stringify(ex.logs, null, 2)}`);
        }
      }
    }
    
    process.exit(0);
  } catch (error: any) {
    console.error('Error:', error);
    process.exit(1);
  }
}

run();
