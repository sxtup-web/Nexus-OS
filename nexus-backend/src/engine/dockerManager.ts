import Docker from 'dockerode';

const docker = new Docker({ socketPath: '/var/run/docker.sock' });

const TARGET_CONTAINERS = ['worker', 'prep', 'brain'];

/**
 * Checks if all required Python containers are running.
 */
export async function checkServicesStatus(): Promise<Record<string, string>> {
  const status: Record<string, string> = {};
  try {
    const containers = await docker.listContainers({ all: true });
    
    for (const target of TARGET_CONTAINERS) {
      const containerInfo = containers.find(c => c.Names.includes(`/${target}`));
      if (containerInfo) {
        status[target] = containerInfo.State; // 'running', 'exited', etc.
      } else {
        status[target] = 'not_found';
      }
    }
  } catch (error) {
    console.error('Error fetching docker status:', error);
  }
  return status;
}

/**
 * Smart Wake: Wakes up the containers if they are not running.
 */
export async function wakeUpServices(): Promise<boolean> {
  console.log('Initiating Smart Wake sequence...');
  try {
    const containers = await docker.listContainers({ all: true });
    let wokeUpAny = false;

    for (const target of TARGET_CONTAINERS) {
      const containerInfo = containers.find(c => c.Names.includes(`/${target}`));
      if (containerInfo && containerInfo.State !== 'running') {
        const container = docker.getContainer(containerInfo.Id);
        console.log(`Waking up container: ${target}`);
        await container.start();
        wokeUpAny = true;
      }
    }
    
    if (wokeUpAny) {
      // Give them a few seconds to initialize their HTTP servers
      console.log('Waiting for services to initialize...');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    
    return true;
  } catch (error) {
    console.error('Error in Smart Wake:', error);
    return false;
  }
}

/**
 * Smart Sleep: Stops the containers to save laptop resources.
 */
export async function sleepServices(): Promise<boolean> {
  console.log('Initiating Smart Sleep sequence to save resources...');
  try {
    const containers = await docker.listContainers({ all: true });

    for (const target of TARGET_CONTAINERS) {
      const containerInfo = containers.find(c => c.Names.includes(`/${target}`));
      if (containerInfo && containerInfo.State === 'running') {
        const container = docker.getContainer(containerInfo.Id);
        console.log(`Putting container to sleep: ${target}`);
        await container.stop();
      }
    }
    return true;
  } catch (error) {
    console.error('Error in Smart Sleep:', error);
    return false;
  }
}
