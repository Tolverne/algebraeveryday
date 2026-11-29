import {validateDraft,type DraftState} from './schema.ts';
export * from './schema.ts';

export const DB_NAME='algebra-everyday';
export const DB_VERSION=2;
export const DRAFT_KEY='current';
export const STORES={drafts:'drafts',history:'history',portfolio:'portfolio'} as const;
export type StoredDraft=Readonly<{revision:number; savedAt:string; draft:DraftState}>;
export class DraftConflictError extends Error {
  constructor(){super('Another tab changed the saved work. Export a backup of this tab before reloading.');this.name='DraftConflictError';}
}
export function openLocalDatabase(factory:IDBFactory=indexedDB):Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=factory.open(DB_NAME,DB_VERSION);
    let blocked=false;
    request.onupgradeneeded=()=>{
      const db=request.result;
      // v1: drafts. v2: separate reserved stores for compact analytics and retained ink.
      for(const name of Object.values(STORES))if(!db.objectStoreNames.contains(name))db.createObjectStore(name);
    };
    request.onblocked=()=>{blocked=true;reject(new Error('Close other Algebra Everyday tabs and try again. Database upgrade is blocked.'));};
    request.onerror=()=>reject(request.error??new Error('Unable to open local storage.'));
    request.onsuccess=()=>{
      const db=request.result;
      if(blocked){db.close();return;}
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}
function readRecord(value:unknown):StoredDraft|null {
  if(value===undefined)return null;
  if(!value||typeof value!=='object')throw new Error('Saved record is invalid.');
  const r=value as StoredDraft;
  if(!Number.isSafeInteger(r.revision)||r.revision<1||r.revision>=Number.MAX_SAFE_INTEGER||typeof r.savedAt!=='string'||!Number.isFinite(Date.parse(r.savedAt)))throw new Error('Saved record metadata is invalid.');
  return {revision:r.revision,savedAt:r.savedAt,draft:validateDraft(r.draft)};
}
export class DraftStore {
  private readonly db:IDBDatabase;
  constructor(db:IDBDatabase){this.db=db;}
  close(){this.db.close();}
  read():Promise<StoredDraft|null>{
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(STORES.drafts,'readonly'),request=tx.objectStore(STORES.drafts).get(DRAFT_KEY);
      tx.oncomplete=()=>{try{resolve(readRecord(request.result));}catch(e){reject(e);}};
      tx.onabort=()=>reject(tx.error??new Error('Local read interrupted.'));
      tx.onerror=()=>reject(tx.error??new Error('Local read failed.'));
    });
  }
  // Compare and swap in one readwrite transaction. Resolve only after durable transaction completion,
  // not the put request. Failed/aborted transactions leave the previous record unchanged.
  save(draft:DraftState,expectedRevision:number|null):Promise<StoredDraft>{
    const valid=validateDraft(draft);
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(STORES.drafts,'readwrite'),store=tx.objectStore(STORES.drafts);
      let next:StoredDraft|undefined,reason:unknown;
      const read=store.get(DRAFT_KEY);
      read.onsuccess=()=>{
        try{
          const previous=read.result as StoredDraft|undefined;
          const revision=previous===undefined?null:previous.revision;
          if(revision!==expectedRevision)throw new DraftConflictError();
          next={revision:(revision??0)+1,savedAt:new Date().toISOString(),draft:valid};
          store.put(next,DRAFT_KEY);
        }catch(e){reason=e;tx.abort();}
      };
      tx.oncomplete=()=>next?resolve(next):reject(new Error('No saved record.'));
      tx.onabort=()=>reject(reason??tx.error??new Error('Local write interrupted.'));
      tx.onerror=()=>{ /* onabort reports the failure */ };
    });
  }
}
export type SaveStatus='ready'|'saving'|'saved'|'error';
export type SaveEvent={status:SaveStatus;message?:string;at?:string};
// Serialize writes from one tab. A failed save never advances the revision; a later retry
// may succeed (quota recovery), but a stale tab cannot silently overwrite another tab.
export class DraftWriter {
  private tail:Promise<boolean>=Promise.resolve(true);
  private sequence=0;
  private revision:number|null;
  private readonly store:DraftStore;
  private readonly report:(event:SaveEvent)=>void;
  constructor(store:DraftStore,revision:number|null,report:(event:SaveEvent)=>void){this.store=store;this.revision=revision;this.report=report;}
  enqueue(draft:DraftState):Promise<boolean>{
    const seq=++this.sequence;
    this.report({status:'saving'});
    const run=this.tail.then(async()=>{
      try{
        const saved=await this.store.save(draft,this.revision);
        this.revision=saved.revision;
        if(seq===this.sequence)this.report({status:'saved',at:saved.savedAt});
        return true;
      }catch(e){
        if(seq===this.sequence)this.report({status:'error',message:e instanceof Error?e.message:'Local storage write failed.'});
        return false;
      }
    });
    this.tail=run;return run;
  }
  flush(){return this.tail;}
}
