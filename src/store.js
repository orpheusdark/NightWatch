import { mkdir, readFile, writeFile, appendFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { now } from './clock.js';

const safeId = (id) => {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('Run ID must contain only letters, digits, _ or -');
  return id;
};
export class RunStore {
  constructor(root = './runs', id = 'demo') { this.root = root; this.id = safeId(id); }
  get statePath() { return join(this.root, this.id + '.json'); }
  get logPath() { return join(this.root, this.id + '.jsonl'); }
  get reportPath() { return join(this.root, this.id + '.md'); }
  async load() {
    try { return JSON.parse(await readFile(this.statePath, 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  }
  async save(state) {
    await mkdir(this.root, {recursive:true});
    const temp = this.statePath + '.' + process.pid + '.tmp';
    await writeFile(temp, JSON.stringify(state, null, 2) + '\n', {mode:0o600});
    await rename(temp, this.statePath);
  }
  async event(type, details={}) {
    await mkdir(this.root, {recursive:true});
    await appendFile(this.logPath, JSON.stringify({at:now(), runId:this.id, type, ...details}) + '\n', {mode:0o600});
  }
  async writeReport(content) { await mkdir(this.root, {recursive:true}); await writeFile(this.reportPath, content, {mode:0o600}); }
}
