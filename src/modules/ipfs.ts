
// const IPFS = require('ipfs-core')
// const Blob = require('node-blob');
import fs from 'fs';
import path from 'path';

//import { Buffer } from 'buffer';
//import { IPFS } from 'ipfs-core';
// import { ImportCandidate } from 'ipfs-core-types/src/utils';
import { AddResult } from 'ipfs-core-types/src/root';
// import { PublishResult } from 'ipfs-core-types/src/name';

import { Key } from 'ipfs-core-types/src/key';

// import { CID } from 'multiformats/cid'
// import * as json from 'multiformats/codecs/json'
// import { sha256 } from 'multiformats/hashes/sha2'

// import * as Block from 'multiformats/block'
// import * as codec from '@ipld/dag-cbor'

import crypto from "crypto";

// import getIpfs from 'ipfs-provider';

//const ipfs = require('ipfs-provider');
const { getIpfs, providers } = require('ipfs-provider');
const { httpClient, jsIpfs } = providers;

import ipfsHttpClient, { CID } from 'ipfs-http-client';
// import IPFS from 'ipfs-core/src/components';
//import { EventEmitter } from 'stream';
// const sharp = require('sharp');
// const ThumbnailGenerator = require('video-thumbnail-generator').default;

export class myIPFS {
    ipfs : any;
    ipfs_backup : any;
    ready: boolean = false;

    constructor(){ 
        this.init().then((ipfs: any) => {}).catch((error) => {
            this.log("Error:", error);
        });
    }

    init() : Promise<any> {
        // console.log("INIT");
        
        return new Promise(async (resolve, reject) => {

            if (this.ipfs) resolve(this.ipfs)
            else {
                try {
                    const { ipfs, provider, apiAddress } = await getIpfs({
                        loadHttpClientModule: () => require('ipfs-http-client'),
                        providers: [
                            httpClient({ apiAddress: '/ip4/0.0.0.0/tcp/5002' }),
                            httpClient({ apiAddress: 'http://173.230.136.69:5002' }),
                            httpClient({ apiAddress: 'http://api.airwire.io:5002' }),
                        ]
                    });
                    //console.log("ipfs", provider);
                    //console.log("provider", provider);
                    //console.log("apiAddress", apiAddress);
                    if(ipfs) {
                        this.ipfs = ipfs;
                        this.ready = true;
                        resolve(ipfs);
                    } else {
                        reject();
                    }
                } catch (err) {
                    console.log("err", err);
                    reject();
                }
                
            }
        })
    }

    addVideo(file : any){
        return new Promise(async (resolve, reject) => {
            if(!this.ready) {
                reject();
                return;
            }
            fs.readFile(file.path, async (err : any, data : any) => {
                if(err) console.log(err);
                else {
                    this.init().then(async (ipfs : any) => {
                        const { cid } = await ipfs.add({
                            path: '/file/video.mp4',
                            content: Uint8Array.from(data).buffer,
                            pin: true,
                        })
                        .catch((err : any) => {
                            console.log('IPFS ERROR', err);
                            reject(err)
                        })
                        console.log("FILE UPLOADED: ", cid.toString());
                        this.backupPin(cid.toString())                        
                        resolve(cid.toString());
                    })
                }
            })
        })
    }

    // addVideoAndThumbnail(file : any){
    //     return new Promise(async (resolve, reject) => {
    //         if(!this.ready) {
    //             reject();
    //             return;
    //         }
    //         fs.readFile(file.path, async (err : any, data : any) => {
    //             if(err) console.log(err);
    //             else {
    //                 //requires ffmpeg installed in os
    //                 //generate thubmnail
    //                 const tg = new ThumbnailGenerator({
    //                     sourcePath: file.path,
    //                     thumbnailPath: 'tmp/',
    //                 });
    //                 //let output = await tg.generate({})
    //                 await tg.generateOneByPercentCb(1, (err:any, result:any) => {
    //                     console.log(result);

    //                     fs.readFile('tmp/'+result, async (err : any, data2 : any) => {
    //                         if(err) console.log(err);
    //                         else {
    //                             this.init().then(async (ipfs : any) => {
    //                                 const { cid } = await ipfs.add({
    //                                     path: '/file/video.mp4',
    //                                     content: Uint8Array.from(data).buffer,
    //                                     pin: true,
    //                                 })
    //                                 .catch((err : any) => {
    //                                     console.log('IPFS ERROR', err);
    //                                     reject(err)
    //                                 })
                                    
    //                                 //let thumbnailBuffer = await sharp(data).resize({ width: 500 }).toBuffer();
    //                                 const { cid:cidThumbnail } = await ipfs.add({
    //                                     path: '/file/image.png',
    //                                     content: Uint8Array.from(data2).buffer,
    //                                     pin: true,
    //                                 })
    //                                 .catch((err : any) => {
    //                                     console.log('IPFS THUMBNAIL ERROR', err);
    //                                     reject(err)
    //                                 })

    //                                 console.log("FILE UPLOADED: ", cid.toString());
    //                                 console.log("THUMBNAIL UPLOADED: ", cidThumbnail.toString());

    //                                 this.backupPin(cid.toString())
    //                                 this.backupPin(cidThumbnail.toString())

    //                                 resolve({cid:cid.toString(),cidThumbnail:cidThumbnail.toString()}); 
                                   
    //                             })
    //                         }
    //                     });
    //                 });
    //             }
    //         })
    //     })
    // }

    addFile(file : any){
        // console.log("Uploading")
        // console.log(file);
        
        return new Promise(async (resolve, reject) => {
            if(!this.ready) {
                // console.log("NOT READY");
                
                reject();
                return;
            }
            fs.readFile(file.path, async (err : any, data : any) => {
                if(err) console.log(err);
                else {
                    this.init().then(async (ipfs : any) => {
                        // console.log("IPFS GOOD", ipfs);
                        
                        const { cid } = await ipfs.add({
                            path: '/file/image.png',
                            content: Uint8Array.from(data).buffer,
                            pin: true,
                        })
                        .catch((err : any) => {
                            console.log('IPFS ERROR', err);
                            reject(err)
                        })
                        console.log("FILE UPLOADED: ", cid.toString());
                        this.backupPin(cid.toString())                        
                        resolve(cid.toString());
                    })
                }
            })
        })
    }

    // addFileAndThumbnail(file : any){
    //     return new Promise(async (resolve, reject) => {
    //         if(!this.ready) {
    //             console.log("IPFS NOT READY");
    //             reject();
    //             return;
    //         }
    //         fs.readFile(file.path, async (err : any, data : any) => {
    //             if(err) console.log(err);
    //             else {
    //                 this.init().then(async (ipfs : any) => {
    //                     const { cid } = await ipfs.add({
    //                         path: '/file/image.png',
    //                         content: Uint8Array.from(data).buffer,
    //                         pin: true,
    //                     })
    //                     .catch((err : any) => {
    //                         console.log('IPFS ERROR', err);
    //                         reject(err)
    //                     })
    //                     let thumbnailBuffer = await sharp(data).resize({ width: 500 }).toBuffer();
    //                     const { cid:cidThumbnail } = await ipfs.add({
    //                         path: '/file/image.png',
    //                         content: thumbnailBuffer,
    //                         pin: true,
    //                     })
    //                     .catch((err : any) => {
    //                         console.log('IPFS THUMBNAIL ERROR', err);
    //                         reject(err)
    //                     })

    //                     console.log("FILE UPLOADED: ", cid.toString());
    //                     console.log("THUMBNAIL UPLOADED: ", cid.toString());

    //                     this.backupPin(cid.toString())
    //                     this.backupPin(cidThumbnail.toString())

    //                     resolve({cid:cid.toString(),cidThumbnail:cidThumbnail.toString()});                        
    //                 })
    //             }
    //         })
    //     })
    // }

    async storeMetadata(metadata : any){
        return new Promise(async (resolve, reject) => {
            
            this.init().then(async (ipfs : any) => {
                const { cid } =  await ipfs.add({
                    content: JSON.stringify(metadata),
                    pin: true
                })
                .catch((err : any) => {
                    console.log('IPFS METADATA ERROR', err);
                    reject(err)
                })
                console.log("META DATA UPLOADED", cid.toString());
                this.backupPin(cid.toString())
                resolve(cid.toString());
            }).catch(() => {
                this.log('Error enabling IPFS');
            })
        })

    }

    async backupPin(cid : string){
        console.log("BACKING UP cid", cid);
        
        const { ipfs } = await getIpfs({
            loadHttpClientModule: () => require('ipfs-http-client'),
            providers: [
                httpClient({ apiAddress: '/ip4/0.0.0.0/tcp/5002' }),
                httpClient({ apiAddress: 'http://173.230.136.69:5002' }),
                httpClient({ apiAddress: 'http://api.airwire.io:5002' }),
            ]
        });

        if (ipfs){
            try {
                ipfs.pin.add(cid)
                console.log("Backup pin success!");
            }
            catch (err) {
                console.log("Something went wrong backup pinning");
            }
        }
    }

    pinCID(cid : string){
        return new Promise(async (resolve, reject) => {
            this.init().then(async (ipfs : any) => {
                try {
                    ipfs.pin.add(cid)
                    resolve(true)
                }
                catch (err : any) {
                    console.log("Pinning error:", err);
                    reject("Pinning error" + err.toString())
                }
            }).catch(() => {
                this.log('Error enabling IPFS');
            })
        })
    }

    async getFile(cid : string){
        if(!this.ready) {
            // this.log('Error: IPFS not ready');
            return;
        }
        for await (const file of this.ipfs.get(cid)) {
            console.log(file.type, file.path)
          
            if (!file.content) continue;
          
            const content = []
          
            for await (const chunk of file.content) {
              content.push(chunk)
            }
          
            console.log(content)
        }
    }

    // cacheSearch(options: CacheOptions): Promise<any> {
    //     return new Promise((resolve, reject) => {
    //         this.init().then(async (ipfs : any) => {
    //             const data = await new Promise<Buffer>((resolve, reject) => {
    //                 if(typeof options.file == 'string') {
    //                     fs.readFile(path.join(global.paths.root, options.file), async (err : any, data : Buffer) => {
    //                         if(err || !data) reject();
    //                         else resolve(data);
    //                     })
    //                 } else {
    //                     reject();
    //                 }
    //             });

    //             let key: string;
    //             if(options.key) key = options.key;
    //             else {
    //                 let keyResult = await this.getNameKey(options.file);
    //                 // key = keyResult.key.name;
    //             }

    //             (<any>ipfs.add)({
    //                 content: Uint8Array.from(data),
    //                 pin: true
    //             }).then(async (result: AddResult) => {
    //                 console.log("FILE UPLOADED: ", result.cid.toString());
    //                 resolve(result.cid)
    //                 // ipfs.name.publish(result.cid, { key }).then((pub: PublishResult) => {
    //                 //     console.log('Publish', pub);
    //                 //     resolve({
    //                 //         cid: new ipfsHttpClient.CID(pub.name),
    //                 //         fileCid: result.cid,
    //                 //         key
    //                 //     })

    //                 // }).catch((err) => {
    //                 //     console.log('IPFS ERROR', err);
    //                 //     reject(err)
    //                 // });
    //             })
    //             .catch((err : any) => {
    //                 console.log('IPFS ERROR', err);
    //                 reject(err)
    //             })
                
    //             // this.backupPin(cid.toString())
    //             // resolve(cid.toString());
    //         })
    //     })
    // }

    async getNameKey(data: ObjectData | string): Promise<string> {
        return new Promise((resolve, reject) => {
            this.init().then(async (ipfs : any) => {
                let strData = JSON.stringify(typeof data == 'string' ? {string: data} : data);
                let keyName = crypto.createHash('sha256').update(strData).digest('hex');
                // let bd = typeof data == 'string' ? {string: data} : data;
                // let block = await Block.encode({ value: bd, codec, hasher: sha256 });
                // let keyName = block.cid.toString();

                console.log('Key Name: ', keyName);

                ipfs.key.gen(keyName).then((key:any) => {
                    console.log('Key', key);
                    resolve(keyName);
                    // resolve({
                    //     keyName,
                    //     key
                    // });
                }).catch((err:any) => {
                    console.log('Name Error: ', err);
                    
                    // if(err.code == 'ERR_KEY_ALREADY_EXISTS') {
                        resolve(keyName);

                        // ipfs.key.info(keyName).then((key) => {
                        //     console.log('Key', key);
                        //     resolve(keyName);
                        //     // resolve({
                        //     //     keyName,
                        //     //     key
                        //     // });
                        // }).catch((err) => {
                        //     console.log('Key Info Error: ', err);
                            
                        // })
                    // } else reject(err);
                });
                
            });
        })
    }


    log(...args: any[]) {
        console.log('[IPFS]', ...args);
    }
}

export interface ObjectData {
    [key:string]: any;
}

// export interface CacheSearchOptions {
//     collection: string;
//     page: number;
//     limit: number;
// }

export interface NameKeyResponse {
    keyName: string;
    key: Key;
}

// export interface CacheOptions {
//     file: File | string;
//     key?: string;
// }

export interface CacheResult {
    cid: ipfsHttpClient.CID,
    fileCid?: ipfsHttpClient.CID; 
    key: string;
}

// test(file : any){
//     let json = {
//         name: "testing 123",
//         description: "testing desc 123",
//         file: "(CurrentURL)/file"
//     }

//     console.log("TESTING");
    

//     // let name = `${file.name}.${file.type.slice(file.type.indexOf('/')+1)}`

//     return new Promise(async (resolve, reject) => {
//         fs.readFile(file.path, async (err : any, data : any) => {
//             if(err) console.log(err);
//             else {
//                 this.init().then(async (ipfs : any) => {
//                     let files = [
//                         {
//                             path: "/asset/metadata.json",
//                             content: JSON.stringify({json}),
//                             pin: true
//                         },
//                         {
//                             path: "/asset/file",
//                             content: Uint8Array.from(data).buffer,
//                             pin: true
//                         }
//                     ]

//                     for await (const result of ipfs.addAll(files)) {
//                         console.log(result)
//                     }
//                 })
//             }
//         })
//     })
// }