// Optional, on-device semantic matching. Model weights download only after opt-in.
let extractor, vectors = new Map();
self.onmessage = async ({data}) => {
  try {
    if (!extractor) {
      const {pipeline} = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.0");
      extractor = await pipeline("feature-extraction", "Xenova/paraphrase-multilingual-MiniLM-L12-v2");
    }
    const query = (await extractor(data.query, {pooling:"mean",normalize:true})).tolist()[0];
    const missing = data.items.filter(x => !vectors.has(x.text));
    for (let i=0;i<missing.length;i+=8) {
      const batch = missing.slice(i,i+8);
      const out = (await extractor(batch.map(x=>x.text), {pooling:"mean",normalize:true})).tolist();
      batch.forEach((x,j)=>vectors.set(x.text,out[j]));
    }
    const scores = data.items.map(x => ({
      id:x.id, score:vectors.get(x.text).reduce((sum,v,i)=>sum+v*query[i],0)
    })).sort((a,b)=>b.score-a.score);
    self.postMessage({id:data.id,scores});
  } catch {
    self.postMessage({id:data.id,error:true});
  }
};
