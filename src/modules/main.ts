import fs from 'fs-extra';
import path from 'path';
import express, { Express } from 'express';
import axios from 'axios';
import http, { Server } from 'http';
import Cors from 'cors';
import framegaurd from 'frameguard';
import session from 'express-session';
/*
    Type Definitions
*/
import { Get } from "./get";
import { Post } from "./post";
import { Arguments } from './arguments';
import { Collection } from './collection/collection';
import { RenderRequest, SocketModule } from './socket';
import { myIPFS } from './ipfs';

declare global {
    namespace NodeJS {
        interface Global {
            args: Arguments;
            collection?: Collection;
            socket?: SocketModule;
            myIpfs: myIPFS;
        }
    }
}

export class Main {
    httpServer: Server;
    get: Get;
    post: Post;

    collection?: Collection;

    constructor(
        private app: Express
    ) {
        global.args = new Arguments();
        global.myIpfs = new myIPFS();
        
        console.log(global.args);
        this.app.set('trust proxy', 1);
        this.app.use(framegaurd());
        this.app.use(express.urlencoded({extended: false}));
        this.app.use(express.json());
        this.app.use(Cors({
            origin: "*"
        }));        
        this.app.use(session({
            secret: 'some secret change later',
            resave: true,
            saveUninitialized: true,
            cookie: { 
                expires: new Date(new Date().getTime() + 300000),
                secure: false,
                sameSite: true
            }
        }));

        this.httpServer = http.createServer(this.app);
        this.get = new Get(this.app);
        this.post = new Post(this.app);
        
        // this.loadCollection().then((collection) => {
        //     // global.collection = collection;
        //     this.processArgs();
        // }).catch((err) => {
        //     console.log('ERROR', err);
        // });

        let socket = global.socket = new SocketModule(this.httpServer);
        if(global.config.type == 'mother') {
            socket.on('idle-workers', () => {
                if(!this.collection) {
                    let collection = this.collection = new Collection();
                    fs.readJSON(path.join(global.paths.root, 'job.josn')).then((job: RenderRequest) => {
                        if(job.pending && job.pending.length) {
                            job.index = job.index.concat(job.pending);
                            job.pending = [];
                        }
                        collection.loadCollection(job.collection).then((coll) => {
                            global.socket?.submitRenderRequest(job);
                        })
                    }).catch((err) => {
                        collection.loadCollection('monumintal').then((coll) => {
                            let nfts: number[] = [];
                            for(let i = 0; i < 1600; i++) {
                                let NFT = coll.pullNFT();
                                if(NFT) {
                                    nfts.push(NFT.index);
                                }
                            }
                            global.socket?.submitRenderRequest({
                                index: nfts,
                                collection: coll.name,
                                hash: ''
                            })
                        })
                    })
                } else {
                    global.socket?.emit('socket-idle-workers');
                }
            })
        }

        let port = global.config.port;
        this.httpServer.listen(port, () => {
            console.log('[MAIN] Server listening on port:', port);
        })
    }

    processArgs() {

    }

    
}