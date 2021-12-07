import { Server } from "http";
import { Server as SocketServer } from "socket.io";
import { io, Socket as SocketClient } from "socket.io-client";
import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { EventEmitter } from "stream";
import { Database } from "./database";
import fs from 'fs-extra';
import axios from 'axios';
import path from 'path';
import { Collection } from "./collection/collection";
import e from "engine.io/node_modules/@types/cors";

export class SocketModule extends EventEmitter{
    private io?: SocketServer | SocketClient;
    
    private db: Database;

    get ready() : boolean {
        return this.io !== undefined;
    }

    private render_requests: { [key:string]: RenderRequest } = {};

    private children: { [key:string]: Child; } = {};
    private id_names: { [key:string]: string } = {};

    private rendering_pending: number[] = [];
    private rendering: number[] = [];

    constructor(private server: Server) {
        super();
        this.db = new Database();
        if(global.config.type == 'mother') {
            this.io = new SocketServer(this.server, {
                allowEIO3: true,
                cors: {
                    origin: "http://localhost:8100",
                    methods: ["GET", "POST"],
                    credentials: true
                },
                transports: ['websocket', 'polling'],
                
            });
            this.initParentListeners();
        } else if (global.config.type == 'child' && global.config.parent != undefined) {
            this.io = io(global.config.parent, {transports: ['websocket']});
            this.initChildListeners()
        } else {
            console.log('SOCKETS DISABLED', this.ready);
        }

        this.log('Loaded');
        this.on('socket-idle-workers', () => {
            let render_collections = Object.keys(this.render_requests);
            if(render_collections.length) {
                let idle_workers = Object.values(this.children).filter((child) => child.status == 'idle');
                if(idle_workers.length) {
                    let collection = this.render_requests[render_collections[0]];
                    if(collection) {
                        let worker_id = idle_workers[0].id;
                        if(worker_id) {
                            let request: RenderCommand = {
                                collection: collection.collection,
                                index: 0,
                                hash: '',
                                number: 0
                            }
                            if(collection.index.length) {
                                request.index = <number>collection.index.shift();
                                request.number = collection.pending!.length + collection.complete!.length; + 1;
                                collection.pending!.push(request.index);
                                (<SocketServer>this.io).to(worker_id).emit('request-render', request);
                                idle_workers[0].status = 'pending';
                            } else {
                                console.log('No more jobs for this collecion');
                                
                            }
                            // this.rendering_pending.push(request.index);
                            
                            
                        } else {
                            console.log('Error fonding idle worker');                            
                        }
                    } else {
                        console.log('Error finding render request');
                    }
                }
            } else {
                console.log('no more jobs');
                
            }
        })
    }

    private initParentListeners() {
        if(this.io) {
            let io = <SocketServer>this.io;
            io.on('connection', (socket) => {
                // this.sockets[socket.id] = {};
                console.log('CHILD SOCKET CONNECTED');
                
                socket.emit('request-name');
                socket.on('name-request', (name: string) => {
                    console.log('CHILD NAME:', name);
                    if(!this.children[name]) {
                        this.children[name] = {
                            id: socket.id,
                            status: 'idle'
                        };
                        this.id_names[socket.id] = name;
                        this.emit('idle-workers');
                    } else {
                        console.log('Who is you??');
                    }
                });

                socket.on('disconnect', () => {
                    if(this.id_names[socket.id]) {
                        let name = this.id_names[socket.id];
                        let child = this.children[name];
                        console.log(`${name} Disconnected`);
                        if(child.current_job) {
                            let request = this.render_requests[child.current_job.collection];
                            if(request && request.pending && request.pending.includes(child.current_job.index)) {
                                console.log('Replace', child.current_job.index, 'into list');
                                
                                request.index.push(child.current_job.index);
                                request.pending.splice(request.pending.indexOf(child.current_job.index), 1);
                            }
                        }

                        delete this.id_names[socket.id];
                        delete this.children[name];
                    } else {
                        console.log('Who dis??');
                    }
                });

                socket.on('render-confirmed', (job: Job) => {
                    // console.log('CONFIRMED');
                    
                    if(job) {
                        let {collection, index} = job
                        // console.log(job, collection_name, index_string);
                        
                        let child_name = this.id_names[socket.id];
                        this.children[child_name].status = 'rendering';
                        this.children[child_name].current_job = job;
                        console.log('CONFIRMED', job, this.render_requests[collection], this.rendering_pending, this.rendering, this.children[child_name]);
                        
                    }
                });

                socket.on('render-started', (job: Job) => {
                    // console.log('STARTED');
                    if(job) {
                        let {collection, index} = job

                        // console.log(job, collection_name, index_string);
                        let request = this.render_requests[collection];
                        let child_name = this.id_names[socket.id];
                        console.log('STARTED', job, this.render_requests[collection], this.rendering_pending, this.rendering, this.children[child_name]);
                    
                    }
                })

                socket.on('render-status', (status: RenderStatus) => {
                    let child_name = this.id_names[socket.id];
                    let [collection_name, index_string] = status.job.split('-');
                    console.log(`Status: ${child_name}, ${collection_name}, ${index_string}, ${status.status}`);
                })

                socket.on('render-complete', (job: Job) => {
                    console.log('COMPLETE', job);
                    
                    if(job) {
                        let {collection, index} = job
                        let child_name = this.id_names[socket.id];
                        if(child_name) {
                            if(this.render_requests[collection].pending!.includes(index) && !this.render_requests[collection].complete!.includes(index)) {
                                this.render_requests[collection].pending!.splice(this.render_requests[collection].pending!.indexOf(index), 1);
                                this.render_requests[collection].complete!.push(index);
                            }
                            this.children[child_name].status = 'idle';
                            this.emit('socket-idle-workers');
                            console.log('COMPLETE', job, this.render_requests[collection], this.rendering_pending, this.rendering, this.children[child_name]);
                            fs.writeJSON(path.join(global.paths.root, 'job.json'), this.render_requests[collection]).catch((err) => {
                                console.log('Error saving job');
                            })
                        }
                    }
                })

                socket.on('render-error', (data: RenderError) => {
                    let child_name = this.id_names[socket.id];
                    let child = this.children[child_name];
                    let {job, error} = data;
                    console.log('Error', job, error);
                    if(job) {
                        let {collection, index} = job;
                        let request = this.render_requests[collection];
                        if(child.current_job && request.pending && request.pending.includes(child.current_job.index)) {
                            console.log('Push ', child.current_job.index, 'Back into list');
                            request.index.push(child.current_job.index);
                            request.pending.splice(request.pending.indexOf(child.current_job.index), 1);
                            delete child.current_job;
                        }
                    }

                    child.status = 'idle';
                    this.emit('socket-idle-workers');
                })
            })
        }
    }

    private initChildListeners() {
        if(this.io) {
            let io = <SocketClient>this.io;
            io.on('connect', () => {
                // this.sockets[socket.id] = {};
                console.log('CONNECTED TO PARENT');
            })

            io.on('request-name', () => {
                let name = global.config.child_name ? global.config.child_name : 'undefined';
                io.emit('name-request', name);
            })
            
            io.on('request-render', async (request: RenderCommand) => {
                let collection = new Collection();
                let job: Job = {
                    collection: request.collection, 
                    index: request.index
                };
                console.log('Got Render Job', request);
                
                io.emit('render-confirmed', job);
                collection.loadCollection(request.collection).then((coll) => {
                    let index = request.index;
                    let NFT = coll.getNFT(index);
                    console.log(NFT);
                    if(NFT) {
                        io.emit('render-started', job);
                        coll.on('status', (status: RenderStatus) => {
                            io.emit('render-status', status);
                        })
                        coll.renderNFT(NFT).then((nft) => {
                            io.emit('render-complete', job);
                            // coll.mintNFT(nft, request.number).then(() => {

                            // }).catch((err) => {
                            //     io.emit('render-error', {
                            //         job,
                            //         error: err
                            //     })
                            // })
                        }).catch((err) => {
                            console.log('CHILD ERROR', job, err);
                            
                            io.emit('render-error', {
                                job,
                                error: err
                            })
                        })
                    } else {
                        io.emit('render-error', job, 'Error loading NFT')
                    }
                    console.log('Collection loaded', request);
                }).catch((err) => {
                    io.emit('render-error', {
                        job,
                        error: err
                    });
                })
            })
        }
    }

    submitRenderRequest(request: RenderRequest) {
        this.render_requests[request.collection] = request;
        this.render_requests[request.collection].pending = [];
        this.render_requests[request.collection].complete = [];
        this.checkForIdle();
    }

    private checkForIdle() {
        for(let child of Object.values(this.children)) {
            if(child.status == 'idle') {
                this.emit('socket-idle-workers');
                return;
            }
        }
    }


    private log(...args: any[]) {
        console.log('[SOCKET] ', ...args);
    }
}

interface Child {
    id: string;
    current_job?: Job;
    status: 'idle' | 'pending' | 'rendering';
}

export interface RenderRequest {
    collection: string;
    hash: string;
    index: number[];
    pending?: number[]
    complete?: number[];
}

interface RenderCommand {
    collection: string;
    hash: string;
    index: number;
    number: number;
}

export interface RenderStatus {
    job: string;
    status: string;
}

interface Job {
    collection: string;
    index: number;
}

interface RenderError {
    job: Job; 
    error: any
}