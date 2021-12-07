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
import { Collection, RenderNFT } from './collection/collection';
import { RenderRequest, SocketModule } from './socket';
import { myIPFS } from './ipfs';
import { isNegative } from 'eosjs/dist/eosjs-numeric';
import { QualityControl } from './quality';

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

        // let collection = this.collection = new Collection();
        // collection.loadCollection('monumintal').then((coll) => {
        //     let quality = new QualityControl();

        //     fs.readdir(path.join(coll.collection_directory, 'output')).then(async (items) => {
        //         console.log(items);
        //         // let directory = path.join(coll.collection_directory, 'output', '_pet');
                
        //         // await quality.validateQuality(directory);
        //         for(let item of items) {
        //             let directory = path.join(coll.collection_directory, 'output', item);
                
        //             await quality.validateQuality(directory);
        //         }
        //     }).catch((err) => {
        //         console.log('Error reading output directory');
                
        //     })
        // })

        let socket = global.socket = new SocketModule(this.httpServer);

        if(global.config.type == 'mother') {
            
            // socket.on('idle-workers', () => {
            //     if(!this.collection) {
            //         let collection = this.collection = new Collection();
            //         fs.readJSON(path.join(global.paths.root, 'job.josn')).then((job: RenderRequest) => {
            //             if(job.pending && job.pending.length) {
            //                 job.index = job.index.concat(job.pending);
            //                 job.pending = [];
            //             }
            //             collection.loadCollection(job.collection).then((coll) => {
            //                 global.socket?.submitRenderRequest(job);
            //             })
            //         }).catch((err) => {
            //             collection.loadCollection('monumintal').then((coll) => {
            //                 let nfts: number[] = coll.pullNFTS(2200).map(n => n.index);
            //                 global.socket?.submitRenderRequest({
            //                     index: nfts,
            //                     collection: coll.name,
            //                     hash: ''
            //                 })
            //             })
            //         })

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
                            let nfts: number[] = coll.pullNFTS(2200).map(n => n.index);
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
        } else {
            // new Collection().loadCollection('monumintal').then(async (coll) => {
            //     let nfts: RenderNFT[] =[]
            //     if(coll.pulled_indexes) {
            //         for(let index of coll.pulled_indexes) {
            //             let nft = coll.getNFT(index);
            //             if(nft) nfts.push(nft);
            //         }
            //     } else {
            //     }
            //     nfts = coll.pullNFTS(2000);

            //     let pulled_indexes = nfts.map(n => n.index);
            //     let rendered_nfts: number[] = coll.rendered_indexes;
            //     let new_renders: number[] = [];

            //     await fs.readJSON(path.join(coll.collection_directory, 'new_rendered_indexes.json')).then((data) => {
            //         if(data && Array.isArray(data)) {
            //             new_renders = data;
            //         }
            //     }).catch((err) => {
            //         console.log('no previous new renders');
            //     });

            //     // await fs.writeJSON(path.join(coll.collection_directory, 'pulled_indexes.json'), pulled_indexes).then(() => {
            //     //     console.log('Saved pulled');
            //     // }).catch((err) => {
            //     //     console.log('Arror saving pulled');
            //     // });

            //     for(let nft of nfts) {
            //         if(coll.rendered_indexes.includes(nft.index)) continue;
            //         console.log('RENDERING', nft);
                    
            //         let rendered = await coll.renderNFT(nft).catch((err) => {
            //             console.log('Error rendering NFT', err);
            //         })

            //         if(rendered) {
            //             rendered_nfts.push(nft.index);
            //             new_renders.push(nft.index);
            //             await fs.writeJSON(path.join(coll.collection_directory, 'rendered_indexes.json'), rendered_nfts).catch((err) => {
            //                 console.log('Error saving rendered_list');
            //             });
            //             await fs.writeJSON(path.join(coll.collection_directory, 'new_rendered_indexes.json'), new_renders).catch((err) => {
            //                 console.log('Error saving new_rendered_list');
            //             });
            //         }
            //     }
            // })
        }



        let port = global.config.port;
        this.httpServer.listen(port, () => {
            console.log('[MAIN] Server listening on port:', port);
        })
    }
}
