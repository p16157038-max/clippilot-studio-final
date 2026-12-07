/** Probe without project data before allowing a full snapshot to be sent to a render service. */
export async function requireRenderService(signal?:AbortSignal):Promise<void>{
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 const response=await fetch('/api/health',{method:'GET',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(2500)]):AbortSignal.timeout(2500),cache:'no-store',credentials:'same-origin'});
 if(!response.ok||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw new Error('No ClipPilot render service is available.');
 const health=await response.json();
 if(health?.status!=='ok'||health?.version!=='1.0.0'||health?.renderReady!==true)throw new Error('The ClipPilot render service is not ready.');
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
}
