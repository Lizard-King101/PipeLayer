# CLAUDE.md - PipeLayer Codebase Guide for AI Assistants

> **Last Updated:** 2025-12-04
> **Version:** 1.1.0
> **Purpose:** Comprehensive guide for AI assistants working with the PipeLayer codebase

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Directory Structure](#directory-structure)
4. [Core Modules](#core-modules)
5. [Development Workflows](#development-workflows)
6. [Configuration](#configuration)
7. [Key Conventions](#key-conventions)
8. [Common Tasks](#common-tasks)
9. [Dependencies](#dependencies)
10. [Important Notes](#important-notes)

---

## Project Overview

**PipeLayer** is a distributed NFT rendering pipeline that dynamically assembles Adobe After Effects projects and renders them into video NFTs. It's designed for high-volume, quality-controlled NFT generation with blockchain integration.

### Key Features
- **Distributed Rendering**: Mother-child architecture for horizontal scaling
- **Quality Validation**: Frame-by-frame quality analysis using QCTools
- **Blockchain Integration**: EOS blockchain minting via EOSJS
- **Decentralized Storage**: IPFS for NFT asset hosting
- **Job Persistence**: Crash-resistant job queue with state management
- **Dynamic Composition**: Attribute-based generative NFT creation

### Technology Stack
- **Runtime**: Node.js + TypeScript (ES5 target, CommonJS modules)
- **HTTP Server**: Express.js
- **Real-time Communication**: Socket.IO (mother-child coordination)
- **Media Processing**: Adobe After Effects CLI, HandBrakeCLI, FFmpeg, QCTools
- **Blockchain**: EOSJS (AirWire/Hyperwire network)
- **Storage**: IPFS, MySQL
- **Build Tool**: TypeScript compiler, ts-node for development

---

## Architecture

### Mother-Child Distributed System

PipeLayer operates in two distinct modes configured via `config.json`:

#### Mother Node (`type: "mother"`)
**Responsibilities:**
- Orchestrates rendering jobs from `job.json`
- Distributes work to connected child nodes via Socket.IO
- Serves collection files and After Effects projects to children
- Manages job queue and state persistence
- Tracks child worker status (idle/pending/rendering)
- Re-queues failed or disconnected jobs

**Workflow:**
```
Load job.json → Wait for idle children → Distribute single job →
Track progress → Handle completion/errors → Update job.json → Repeat
```

#### Child Node (`type: "child"`)
**Responsibilities:**
- Connects to parent mother node
- Requests and caches collection definitions
- Downloads After Effects projects as needed
- Executes full rendering pipeline
- Reports status and completion to mother

**Workflow:**
```
Connect to mother → Receive job → Load collection →
Render pipeline (Setup → Render → Encode → Transpile → Quality) →
Report completion → Await next job
```

### Communication Flow

```
Mother                          Child
  |                               |
  |-------- 'request-render' ---->|  (Send job with index)
  |                               |
  |<------ 'render-confirmed' ----|  (Acknowledge receipt)
  |                               |
  |<------- 'render-started' -----|  (Begin rendering)
  |                               |
  |<------- 'render-status' ------|  (Progress updates)
  |                               |
  |<------ 'render-complete' -----|  (Success) OR
  |<------- 'render-error' -------|  (Failure - job re-queued)
  |                               |
```

---

## Directory Structure

```
PipeLayer/
├── src/                          # TypeScript source code
│   ├── index.ts                  # Entry point - global setup
│   ├── modules/                  # Core functionality modules
│   │   ├── main.ts              # Application initialization
│   │   ├── socket.ts            # Socket.IO mother-child communication
│   │   ├── arguments.ts         # CLI argument parser
│   │   ├── get.ts               # GET route handler (file serving)
│   │   ├── post.ts              # POST route handler
│   │   ├── contract.ts          # EOS blockchain interactions
│   │   ├── database.ts          # MySQL operations
│   │   ├── ipfs.ts              # IPFS upload/pinning
│   │   ├── quality.ts           # QCTools video validation
│   │   └── collection/          # NFT collection management
│   │       ├── collection.ts    # Main collection class
│   │       └── attribute.ts     # Attribute definitions
│   └── types/                   # TypeScript type definitions
│       ├── config.d.ts          # Configuration types
│       ├── collection.d.ts      # Collection/attribute types
│       ├── asset.d.ts           # Asset data structures
│       └── eth_abi.ts           # Ethereum ABI types
│
├── _collections/                # Collection data (gitignored)
│   └── {collection_name}/
│       ├── collection.json      # Attribute definitions
│       ├── minted_indexes.json  # Already minted NFTs
│       ├── rendered_indexes.json # Successfully rendered
│       ├── pulled_indexes.json  # Queued for rendering
│       ├── render/              # After Effects project
│       │   └── project.aep
│       ├── assets/              # Source files for attributes
│       └── output/              # Rendered NFTs
│           └── {index}/
│               ├── video.mp4
│               ├── thumb.gif
│               └── report.json
│
├── build/                       # Compiled JavaScript (gitignored)
├── cache/                       # Temporary cached files
├── node_modules/                # Dependencies (gitignored)
│
├── config.json                  # Runtime configuration
├── job.json                     # Current job state
├── indexes.json                 # Index mapping data
├── package.json                 # Dependencies and scripts
├── tsconfig.json                # TypeScript compiler config
├── nodemon.json                 # Development server config
└── README.md                    # User documentation
```

---

## Core Modules

### 1. Entry Point: `src/index.ts`

**Purpose:** Global initialization and application bootstrap

**Key Actions:**
- Parses CLI arguments into key-value pairs
- Sets up `global.paths` with root and cache directories
- Loads `global.config` from `config.json`
- Instantiates Express app
- Delegates to `Main` class

**Global Objects:**
```typescript
global.paths = {
  root: string,    // Project root directory
  cache: string    // Cache directory path
}
global.config = Config  // See config.d.ts
```

### 2. Main Application: `src/modules/main.ts`

**Purpose:** Application initialization and server setup

**Initialization Sequence:**
1. Parse CLI arguments with `Arguments` class
2. Initialize global IPFS instance
3. Configure Express middleware:
   - CORS with credentials
   - Body parser (JSON/URL-encoded)
   - Express session with 1-hour timeout
4. Set up HTTP server
5. Initialize GET and POST route handlers
6. Initialize Socket.IO module (if enabled)
7. Start listening on configured port

**Important:** The Main class is the orchestration hub for all subsystems.

### 3. Socket Module: `src/modules/socket.ts`

**Purpose:** Real-time mother-child communication and job distribution

#### Mother Node Logic

**Child Connection Tracking:**
```typescript
children = {
  [socketId]: {
    name: string,           // Child identifier
    status: 'idle' | 'pending' | 'rendering',
    request: {              // Current job
      index: number,
      collection: string
    }
  }
}
```

**Event Handlers:**
- `connection` - Register new child worker
- `disconnect` - Re-queue incomplete jobs, remove child
- `render-confirmed` - Update child status to 'rendering'
- `render-started` - Log render start
- `render-status` - Log progress updates
- `render-complete` - Mark job complete, update job.json
- `render-error` - Re-queue job to `index[]` array

**Job Distribution:**
- Triggered by `'idle-workers'` event from child
- Checks for available jobs in `job.index[]`
- Pops one index from queue
- Emits `'request-render'` to idle child
- Moves index to `job.pending[]`
- Persists state to `job.json`

#### Child Node Logic

**Connection:**
- Connects to `config.parent` URL
- Sends child name for identification

**Event Handlers:**
- `request-render` - Receive job, load collection, execute pipeline
- Auto-emits `'idle-workers'` on connection and after job completion

### 4. Collection Module: `src/modules/collection/collection.ts`

**Purpose:** NFT generation, rendering orchestration, and attribute management

#### Key Methods

**Initialization:**
- `constructor(options: CollectionOptions)` - Load from collection.json
- `formatAttributes()` - Normalize and order attributes
- `createAttributeMap()` - Generate all possible NFT combinations
- `loadIndexes()` - Load minted/rendered/pulled state

**NFT Generation:**
- `pullNFT()` - Random selection using Gaussian distribution for rarity
- `pullNFTS(count)` - Pull multiple unique NFTs
- `getNFT(identifier)` - Get by index number or map string (e.g., "a01_g_cl02_s_bike")
- `genMap()` - Pre-generate all permutations (can be millions)

**Rendering Pipeline:**
```typescript
async render(index: number): Promise<void>
  └─> SetupFiles()        // Copy attribute files to render directory
      └─> AERender()      // Spawn After Effects CLI
          └─> Encode()    // HandBrakeCLI to MP4
              └─> Transpile()    // FFmpeg to GIF
                  └─> validateQuality()  // QCTools analysis
```

**State Management:**
- `minted_indexes[]` - Already on blockchain
- `rendered_indexes[]` - Successfully rendered locally
- `pulled_indexes[]` - Selected for rendering
- `saveIndexes()` - Persist to JSON files

**Process Spawning Pattern:**
```typescript
// After Effects rendering example
const aerender = spawn('aerender', [
  '-project', projectPath,
  '-comp', composition,
  '-output', outputPath
]);

// Listen for completion
aerender.on('close', (code) => {
  if (code === 0) resolve();
  else reject(new Error('Render failed'));
});
```

### 5. Attribute Module: `src/modules/collection/attribute.ts`

**Purpose:** Individual attribute definition and permutation calculation

**Attribute Types:**
- `file` - Moves files to render directory (e.g., background images)
- `comp` - Defines After Effects composition to render
- `suffix` - Appends to other attribute names (e.g., color modifiers)

**Key Features:**
- Calculates total permutations including nullable options
- Manages file path mapping and replacement
- Supports attribute dependencies and ordering
- Nullable attributes add "none" option for optional traits

**Example Attribute:**
```typescript
{
  name: "background",
  label: "Background",
  type: "file",
  order: 1,
  file_extension: ".png",
  file_source_directory: "assets/backgrounds",
  file_destination_directory: "render/footage",
  file_replacement_name: "background",
  standard_deviation: 1.5,  // Rarity distribution
  options: [
    { name: "a01", label: "Atlanta 1" },
    { name: "a02", label: "Atlanta 2" }
  ]
}
```

### 6. Quality Module: `src/modules/quality.ts`

**Purpose:** Video quality validation using QCTools

**Workflow:**
1. `generateReport(videoPath)` - Spawn `qcli` CLI tool
2. `openReport(gzPath)` - Unzip XML.gz report
3. `readReport(xmlPath)` - Parse XML to JSON
4. Analyze YDIF (Y-plane difference) values frame-by-frame
5. Calculate quality percentage: `(maxDiff - threshold) / maxDiff * 100`
6. **Reject if quality < 20%** (indicates rendering glitches)
7. Generate ASCII chart visualization for logs

**Quality Metrics:**
- **YDIF**: Luma difference between frames (detects static frames)
- **Threshold**: Maximum difference across all frames
- **Chart**: Visual representation of quality over time

### 7. IPFS Module: `src/modules/ipfs.ts`

**Purpose:** Decentralized file storage with redundancy

**Key Features:**
- **Provider Fallback**: Tries local IPFS node, then remote providers
- **Auto-pinning**: Ensures files persist on network
- **Backup Pinning**: Secondary nodes for redundancy
- **Named Keys**: SHA256-based key generation for assets

**Methods:**
- `uploadVideo(path, name)` - Upload video with metadata
- `uploadImage(path, name)` - Upload image asset
- `uploadJSON(data, name)` - Upload metadata object
- `pinToBackup(cid)` - Pin to secondary IPFS nodes

**Provider List:**
```typescript
providers = [
  'http://127.0.0.1:5001',           // Local node
  'https://ipfs.siliconswamp.info',  // Remote 1
  'https://ipfs2.siliconswamp.info'  // Remote 2
]
```

### 8. Contract Module: `src/modules/contract.ts`

**Purpose:** EOS blockchain interaction for NFT minting

**Key Methods:**
- `getRows(table, scope)` - Query blockchain table data
- `pushTransaction(action)` - Execute single blockchain action
- `pushTransactions(actions[])` - Execute multiple actions atomically

**Configuration:**
- Uses `config.API_ENDPOINT` for blockchain RPC
- Signs with `config.AIRWIRE_ACTIVE_PRIVATE` key
- Actor: `config.AIRWIRE_ACTIVE_PUBLIC` converted to account name

**Example Transaction:**
```typescript
await pushTransaction({
  account: 'eosio.nft',
  name: 'mint',
  authorization: [{
    actor: accountName,
    permission: 'active'
  }],
  data: {
    to: recipientAccount,
    asset_id: nftIndex,
    metadata: ipfsHash
  }
});
```

### 9. Database Module: `src/modules/database.ts`

**Purpose:** MySQL database operations

**Key Methods:**
- `select(table, where, columns)` - Query records
- `insert(table, data)` - Single insert
- `insertMultiple(table, data[])` - Batch insert
- `update(table, data, where)` - Update records
- `getRow(table, where)` - Single row retrieval
- `loadData(schema, data)` - Schema-aware bulk loading

**Connection:**
- Uses `global.config.database` for credentials
- Connection pooling via `mysql.createPool()`

### 10. Arguments Module: `src/modules/arguments.ts`

**Purpose:** CLI argument parsing with aliases

**Supported Arguments:**

| Argument | Aliases | Description | Example |
|----------|---------|-------------|---------|
| `-pulls` | `-pull`, `-p` | Number of NFTs to pull | `-p=300` |
| `-source` | `-src`, `-s` | JSON file with indexes | `-src=list.json` |
| `-nft` | `-NFT`, `-n` | Specific NFT to render | `-n=12374` |
| `-output` | `-o` | Output directory | `-o=nfts` |
| `-render` | `-r` | Start rendering immediately | `-r` |
| `-collection` | `-c` | Collection JSON path | `-c=path/to/collection.json` |
| `-dev` | `-d` | Force child mode | `-d` |
| `-pull-destination` | `-pull-dest`, `-pd` | Save pulls directory | `-pd=lists` |
| `-split-pulls` | `-split`, `-sp` | Split pulls into N files | `-sp=4` |

**Usage Example:**
```bash
npm start -- -p=300 -r -o=output
```

### 11. GET Handler: `src/modules/get.ts`

**Purpose:** Serve collection files to child nodes

**Routes:**
- `/collection/{name}/**` - Stream any file from collection directory
- Automatically sets correct MIME types
- Used by children to download After Effects projects and assets

**Example Request:**
```
GET /collection/monumintal/render/project.aep
→ Streams _collections/monumintal/render/project.aep
```

### 12. POST Handler: `src/modules/post.ts`

**Purpose:** API endpoint handler (minimal implementation)

**Current Behavior:**
- Logs request body
- Returns `{ok: true}`
- Placeholder for future API expansion

---

## Development Workflows

### Starting Development

#### Mother Node (Job Orchestrator)
```bash
# Install dependencies
npm install

# Configure as mother
# Edit config.json: { "type": "mother", "port": 3000 }

# Start development server
npm run serve   # Uses nodemon for auto-reload

# Or start directly
npm start
```

#### Child Node (Worker)
```bash
# Install dependencies
npm install

# Configure as child
# Edit config.json: {
#   "type": "child",
#   "parent": "http://mother-ip:3000",
#   "child_name": "worker-1"
# }

# Start child
npm start
```

### Building for Production

```bash
# Compile TypeScript to JavaScript
npm run build

# Output: build/ directory with compiled .js files

# Run production build
node build/index.js
```

### Running Specific Tasks

#### Pull NFTs without Rendering
```bash
npm start -- -p=100 -pd=lists
# Pulls 100 random NFTs and saves indexes to lists/
```

#### Render Specific NFT
```bash
npm start -- -n=12374 -r
# Renders NFT at index 12374
```

#### Render from Source List
```bash
npm start -- -src=my-list.json -r
# Renders all NFTs in my-list.json array
```

### Job Management

#### Creating a Render Job

**Edit `job.json`:**
```json
{
  "index": [1001, 1002, 1003],     // NFTs to render
  "collection": "monumintal",       // Collection name
  "hash": "",                       // Job identifier
  "pending": [],                    // Currently rendering
  "complete": []                    // Finished
}
```

**Start mother node:**
```bash
npm start
# Mother will distribute jobs to connected children
```

#### Monitoring Job Progress

**Check `job.json` in real-time:**
- `index[]` decreases as jobs are distributed
- `pending[]` shows actively rendering NFTs
- `complete[]` grows as renders finish

**Console Logs:**
- Mother: Shows job distribution and child status
- Child: Shows render progress and quality metrics

#### Resuming Failed Jobs

**Automatic Resume:**
- Mother persists state to `job.json` on every completion
- Restart mother node - it will load remaining jobs
- Disconnected child jobs automatically re-queue

**Manual Resume:**
- Check `pending[]` for stuck jobs
- Move back to `index[]` array
- Restart mother node

### Collection Setup

#### Directory Structure
```bash
mkdir -p _collections/my-collection/{render,assets,output}
```

#### Create `collection.json`
```json
{
  "name": "mycollection",
  "display_name": "My Collection",
  "render_directory": "_collections/my-collection/render",
  "ae_project": "project.aep",
  "composition": "MainComp",
  "attributes": {
    "background": {
      "name": "background",
      "label": "Background",
      "type": "file",
      "order": 1,
      "file_extension": ".png",
      "file_source_directory": "_collections/my-collection/assets/backgrounds",
      "file_destination_directory": "_collections/my-collection/render/footage",
      "file_replacement_name": "bg",
      "options": [
        { "name": "bg1", "label": "Background 1" },
        { "name": "bg2", "label": "Background 2" }
      ]
    }
  }
}
```

#### Place Assets
```bash
# Copy After Effects project
cp project.aep _collections/my-collection/render/

# Add attribute files
cp bg1.png _collections/my-collection/assets/backgrounds/
cp bg2.png _collections/my-collection/assets/backgrounds/
```

---

## Configuration

### `config.json` Structure

```json
{
  "port": 3000,
  "type": "mother",  // or "child"
  "parent": "http://127.0.0.1:3000",  // For child nodes only
  "child_name": "worker-1",            // For child nodes only
  "database": {
    "host": "localhost",
    "database": "nft_db",
    "user": "root",
    "password": "password"
  },
  "API_ENDPOINT": "https://hyperwire.siliconswamp.info",
  "AIRWIRE_ACTIVE_PUBLIC": "EOS7wCXmfVuQdZkx4JHbcfc16RLKrHi2ELqUtkje73bVg98N8Yavi",
  "AIRWIRE_ACTIVE_PRIVATE": "5Kdt2gigGFoGiuRnth5qk5YQFiSQhZJNfgitZSe2KKzp1qZ27tn",
  "AES_KEY": "airwire-encrypt",
  "socketio": true  // Enable Socket.IO for distributed rendering
}
```

### TypeScript Configuration: `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "es5",
    "module": "commonjs",
    "lib": ["es6"],
    "outDir": "build",
    "rootDir": "src",
    "strict": true,
    "noImplicitAny": true,
    "esModuleInterop": true,
    "resolveJsonModule": true
  }
}
```

### Nodemon Configuration: `nodemon.json`

```json
{
  "watch": ["src"],
  "ext": ".ts,.js",
  "exec": "npx ts-node ./src/index.ts"
}
```

---

## Key Conventions

### Code Style

#### TypeScript Patterns
- **Target**: ES5 with CommonJS modules
- **Strict Mode**: Enabled (`noImplicitAny: true`)
- **Imports**: Use ES6 imports, compiled to CommonJS requires
- **Global Augmentation**: Extends `NodeJS.Global` interface for `paths` and `config`

#### Naming Conventions
- **Classes**: PascalCase (e.g., `Collection`, `Attribute`)
- **Functions/Methods**: camelCase (e.g., `pullNFT`, `validateQuality`)
- **Files**: lowercase with hyphens for types, camelCase for modules
- **Constants**: UPPERCASE_SNAKE_CASE (e.g., `API_ENDPOINT`)

#### Promise Patterns
```typescript
// Consistent promise-based async operations
return new Promise((resolve, reject) => {
  process.on('close', (code) => {
    if (code === 0) resolve();
    else reject(new Error('Process failed'));
  });
});
```

### Error Handling

#### Socket Errors
```typescript
// Child disconnect - re-queue job
socket.on('disconnect', () => {
  if (children[socket.id].status === 'rendering') {
    job.index.push(children[socket.id].request.index);
    saveJob();
  }
  delete children[socket.id];
});
```

#### Render Errors
```typescript
// Re-queue failed render
socket.on('render-error', (data) => {
  job.index.push(data.index);  // Return to queue
  children[socket.id].status = 'idle';
  saveJob();
});
```

#### Quality Validation
```typescript
// Delete low-quality renders
if (qualityPercentage < 20) {
  fs.unlinkSync(videoPath);
  reject(new Error('Quality below threshold'));
}
```

### File Operations

#### Path Construction
```typescript
// Always use path.join() for cross-platform compatibility
const collectionPath = path.join(
  global.paths.root,
  '_collections',
  collectionName
);
```

#### File Copying (Attribute Setup)
```typescript
// Use fs-extra for enhanced operations
await fs.copy(sourcePath, destPath, { overwrite: true });
```

#### JSON Persistence
```typescript
// Pretty-print with 2-space indent
fs.writeFileSync(
  path.join(collectionPath, 'rendered_indexes.json'),
  JSON.stringify(this.rendered_indexes, null, 2)
);
```

### Process Spawning

#### External Tools Pattern
```typescript
import { spawn } from 'child_process';

// Spawn with arguments array
const process = spawn('command', [
  '-arg1', 'value1',
  '-arg2', 'value2'
]);

// Capture output
let output = '';
process.stdout.on('data', (data) => {
  output += data.toString();
  console.log(data.toString());
});

// Handle completion
process.on('close', (code) => {
  if (code === 0) resolve(output);
  else reject(new Error(`Command failed with code ${code}`));
});
```

### Socket.IO Communication

#### Event Naming
- Use kebab-case: `'request-render'`, `'render-complete'`
- Prefix with action: `'render-*'`, `'idle-*'`

#### Data Payloads
```typescript
// Always include essential context
socket.emit('request-render', {
  index: nftIndex,
  collection: collectionName,
  hash: jobHash
});
```

### State Management

#### Job State Persistence
```typescript
// Save after every state change
function saveJob() {
  fs.writeFileSync(
    path.join(global.paths.root, 'job.json'),
    JSON.stringify(job, null, 2)
  );
}
```

#### Collection State
```typescript
// Separate files for different states
- minted_indexes.json    // Blockchain-confirmed
- rendered_indexes.json  // Locally completed
- pulled_indexes.json    // Selected for rendering
```

---

## Common Tasks

### Adding a New Attribute Type

1. **Update Type Definition** (`src/types/collection.d.ts`):
```typescript
type: 'file' | 'comp' | 'suffix' | 'new-type'
```

2. **Handle in Attribute Class** (`src/modules/collection/attribute.ts`):
```typescript
if (this.type === 'new-type') {
  // Implement new-type logic
}
```

3. **Implement in Collection** (`src/modules/collection/collection.ts`):
```typescript
// Add handling in SetupFiles() or AERender()
```

### Adding a Socket Event

**Mother Side** (`src/modules/socket.ts`):
```typescript
socket.on('new-event', (data) => {
  // Handle event
  console.log('New event received:', data);
});
```

**Child Side** (`src/modules/socket.ts`):
```typescript
// Emit from child
this.socket.emit('new-event', {
  message: 'Event data'
});
```

### Adding API Endpoint

**POST Handler** (`src/modules/post.ts`):
```typescript
app.post('/api/new-endpoint', (req, res) => {
  // Handle request
  res.json({ success: true, data: result });
});
```

**GET Handler** (`src/modules/get.ts`):
```typescript
app.get('/api/data/:id', (req, res) => {
  const id = req.params.id;
  // Fetch and return data
  res.json(data);
});
```

### Debugging Rendering Issues

1. **Check After Effects CLI Output:**
```typescript
// In collection.ts AERender() method
aerender.stdout.on('data', (data) => {
  console.log('[AE]', data.toString());
});
```

2. **Validate File Paths:**
```typescript
// Before rendering
console.log('Project path:', projectPath);
console.log('Output path:', outputPath);
console.log('Composition:', composition);
```

3. **Check Quality Report:**
```typescript
// In quality.ts
const report = await readReport(xmlPath);
console.log('Quality data:', report);
```

### Scaling Workers

**Add Child Node:**
1. Clone repository to new machine
2. Configure `config.json`:
```json
{
  "type": "child",
  "parent": "http://mother-ip:3000",
  "child_name": "worker-2"  // Unique name
}
```
3. Install After Effects, HandBrakeCLI, FFmpeg, QCTools
4. Start: `npm start`

**Mother Auto-distributes:**
- No code changes needed
- Mother detects new child on connection
- Jobs distributed to all idle workers

---

## Dependencies

### External Tools (Must Be Installed)

#### Adobe After Effects
- **CLI**: `aerender` (must be in system PATH)
- **Purpose**: Render After Effects compositions
- **Platform**: Windows, macOS
- **Documentation**: https://helpx.adobe.com/after-effects/using/automated-rendering-network-rendering.html

#### HandBrakeCLI
- **Purpose**: Video encoding to MP4
- **Installation**: https://handbrake.fr/downloads.php
- **Usage**: `HandBrakeCLI -i input.avi -o output.mp4`

#### FFmpeg
- **Purpose**: GIF thumbnail generation
- **Installation**: https://ffmpeg.org/download.html
- **Usage**: `ffmpeg -i video.mp4 -vf scale=320:-1 thumb.gif`

#### QCTools CLI (`qcli`)
- **Purpose**: Video quality analysis
- **Installation**: https://github.com/bavc/qctools
- **Usage**: `qcli -i video.mp4 -o report.xml.gz`

### Node.js Packages

#### Production Dependencies
- **airwirenft** - AirWire NFT JavaScript SDK
- **axios** - HTTP client for API requests
- **eosjs** - EOS blockchain interaction
- **express** - HTTP server framework
- **socket.io** / **socket.io-client** - Real-time communication
- **ipfs** / **ipfs-provider** - IPFS integration
- **mysql** - MySQL database driver
- **fs-extra** - Enhanced file system operations
- **sharp** - Image processing
- **node-cron** - Scheduled tasks
- **asciichart** - Terminal graphs for quality visualization

#### Development Dependencies
- **typescript** - TypeScript compiler
- **ts-node** - TypeScript execution for development
- **nodemon** - Auto-restart on file changes
- **@types/** - TypeScript type definitions
- **rimraf** - Cross-platform directory removal

### System Requirements

- **Node.js**: v14+ (uses Node.js v14 types)
- **TypeScript**: v4.2.3+
- **OS**: Windows, macOS, or Linux with Adobe AE support
- **RAM**: 16GB+ recommended for After Effects rendering
- **Storage**: Large capacity for video output

---

## Important Notes

### Security Considerations

⚠️ **CRITICAL:** The `config.json` file contains sensitive credentials:
- **Private Keys**: `AIRWIRE_ACTIVE_PRIVATE` for blockchain signing
- **Database Credentials**: MySQL username/password
- **Encryption Keys**: `AES_KEY` for data encryption

**Never commit `config.json` to version control with real credentials.**

### Performance Optimization

#### Distributed Rendering
- Scale horizontally by adding child nodes
- Each child processes one NFT at a time
- Mother distributes jobs in FIFO order from `job.index[]`

#### Caching
- Children cache collection definitions locally
- After Effects projects downloaded once per child
- Reduces network overhead on repeated renders

#### Job Batching
- Pull large batches: `npm start -- -p=1000 -pd=batches`
- Split into multiple job files for parallel mother nodes
- Prevents single point of failure

### Known Limitations

1. **No Unit Tests**: Codebase lacks automated testing
2. **Error Recovery**: Manual intervention required for some failures
3. **Quality Threshold**: Hardcoded 20% minimum (see `src/modules/quality.ts`)
4. **Single Job**: Mother processes one job.json at a time
5. **File Locking**: No distributed file locking between mothers

### Recent Changes (Git History)

**Latest Commits:**
- `99c82c6` - Update config.json
- `2fea7d9` - Fix report reading audio frame and pushing error/disconnect job back into list
- `e39e04f` - Catch graphing error
- `cc450ca` - Validate correct directory video
- `e3bae91` - Fix catch

**Key Features Added:**
- Quality detection improvements
- Error handling for disconnected jobs
- Video directory validation
- Report parsing fixes

### Working with AI Assistants

#### Before Making Changes
1. **Read relevant modules** - Understand current implementation
2. **Check type definitions** - Ensure type safety
3. **Review recent commits** - Understand latest changes
4. **Test on child first** - Safer than mother for experiments

#### When Debugging
1. **Check logs** - Both mother and child consoles
2. **Inspect job.json** - Verify state persistence
3. **Validate collection.json** - Common source of errors
4. **Check external tools** - Ensure aerender, HandBrakeCLI, etc. are accessible

#### When Adding Features
1. **Follow existing patterns** - Maintain consistency
2. **Update type definitions** - TypeScript enforces contracts
3. **Handle errors gracefully** - Re-queue on failure
4. **Persist state changes** - Use JSON files for durability
5. **Document in CLAUDE.md** - Keep this file updated

---

## Getting Help

### Resources
- **README.md**: User-facing documentation
- **Source Comments**: Inline documentation in code
- **Type Definitions**: `src/types/*.d.ts` for data structures
- **Git History**: `git log --oneline` for recent changes

### Common Issues

**Issue**: Child can't connect to mother
- **Check**: `config.parent` URL is correct
- **Check**: Mother is running and port is open
- **Check**: `config.socketio: true` on mother

**Issue**: Render fails with "aerender not found"
- **Check**: Adobe After Effects installed
- **Check**: `aerender` in system PATH
- **Platform**: Windows uses `aerender.exe`

**Issue**: Quality check fails
- **Check**: `qcli` installed and in PATH
- **Check**: Video file exists and is valid
- **Check**: Audio tracks may cause parsing errors

**Issue**: Job doesn't persist after crash
- **Check**: `job.json` exists and is valid JSON
- **Check**: File permissions allow writing
- **Check**: Disk space available

---

## Maintenance Checklist

### Regular Maintenance
- [ ] Review `job.json` for stuck jobs in `pending[]`
- [ ] Clean up `_collections/*/output` old renders
- [ ] Monitor disk space (video files are large)
- [ ] Check IPFS pinning status for uploaded NFTs
- [ ] Verify blockchain minting confirmations

### Before Major Changes
- [ ] Backup `_collections/` data
- [ ] Backup `job.json` and related state files
- [ ] Test on development child node first
- [ ] Review type definitions for breaking changes
- [ ] Update this CLAUDE.md file

### After Updates
- [ ] Rebuild: `npm run build`
- [ ] Test rendering pipeline end-to-end
- [ ] Verify Socket.IO communication
- [ ] Check quality validation threshold
- [ ] Update documentation as needed

---

**End of CLAUDE.md**

*This document should be updated whenever significant architectural changes are made to the codebase.*
