// Mock service: replace these with real API calls during backend integration.
const wait=()=>new Promise(r=>setTimeout(r,600));
export async function login(_email:string,password:string){await wait();if(password==='wrongpass')throw new Error('Email or password is incorrect.');}
export async function submit(_data:unknown){await wait();}
