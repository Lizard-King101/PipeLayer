import path, { resolve } from "path";
import { CollectionOptions, AttributeOptions, AttributeOption } from "../../types/collection";
import { Attribute } from "./attribute";
import fs from 'fs-extra';
import axios from 'axios'; 
import { spawn } from 'child_process';
import { EventEmitter } from "stream";
import { RenderStatus } from "../socket";
import { myIPFS } from "../ipfs";
import { Contract } from "../contract";
import { QualityControl } from "../quality";
// import { Asset } from "../asset";

let nft_index = 0;

export class Collection extends EventEmitter {
    name: string = '';
    display_name: string = '';
    composition?: string;
    attribute_options: { [key:string]: AttributeOptions } = {}; 
    attributes: { [key:string]: Attribute } = {};
    private formated_attributes: Attribute[] = [];
    ae_project?: string;
    collection_directory: string = path.join(global.paths.root);
    render_directory: string = path.join(global.paths.root, 'render');

    minted_indexes: number[] = [];
    rendered_indexes: number[] = [];
    pulled_indexes: number[] = [];

    attribute_map: { [key:string]: RenderNFT } = {};
    index_map: { [key:number]: string } = {};

    permutations = 0;
    valid_collection: boolean = true;
    loaded: boolean = false;

    ipfs: myIPFS;
    contract: Contract;
    quality: QualityControl;
    // asset: Asset;

    constructor(options?: CollectionOptions) {
        super();
        nft_index = 0;
        this.ipfs = global.myIpfs;
        this.contract = new Contract();
        this.quality = new QualityControl();
        // this.asset = new Asset();

        if(options) {
            this.init(options);
        }
    }

    public loadCollection(collection: string): Promise<Collection> {
        return new Promise(async (resolve, reject) => {
            let collection_directory = global.config.type == 'mother' ? path.join(global.paths.root, '_collections') : path.join(global.paths.root, '_saved_collections');
            console.log('Loading Collection', collection_directory, collection);
            
            let coll: CollectionOptions = await fs.readJSON(path.join(collection_directory, collection, 'collection.json')).catch((err) => {
                if(global.config.type == 'mother') {
                    reject({
                        message: 'Error loading Collection JSON',
                        err
                    });
                    return;
                }
                console.log("Counld not laod collection.json");
            });

            let minted = await fs.readJSON(path.join(collection_directory, collection, 'minted_indexes.json')).catch((err) => {
                console.log('No Minted');
            });
            if(minted && Array.isArray(minted)) {
                this.minted_indexes = minted;
            }

            let rendered = await fs.readJSON(path.join(collection_directory, collection, 'rendered_indexes.json')).catch((err) => {
                console.log('No Rendered');
            });
            if(rendered && Array.isArray(rendered)) {
                this.rendered_indexes = rendered;
            }

            let pulled = await fs.readJSON(path.join(collection_directory, collection, 'pulled_indexes.json')).catch((err) => {
                console.log('No Rendered');
            });
            if(pulled && Array.isArray(pulled)) {
                this.pulled_indexes = pulled;
            }

            if(!coll && global.config.type == 'child' && global.config.parent != undefined) {
                let response = await axios.get<CollectionOptions>(`${global.config.parent}/collection/${collection}/collection.json`).catch((err) => {
                    reject({
                        message: 'Error requesting collection from mother',
                        err
                    });
                    return;
                });
                if(response && response.data) {
                    coll = response.data;
                    // console.log(response.data);
                    await fs.mkdir(path.join(collection_directory, collection), { recursive: true }).catch((err) => {
                        console.log('Directory exists continue');
                    });

                    await fs.writeJSON(path.join(collection_directory, collection, 'collection.json'), coll).then(() => {
                        console.log('Collection saved');
                    }).catch((err) => {
                        console.log('Error saving collection', err);
                    });
                } else {
                    reject({
                        message: "Mother doesn't love me",
                        error: response
                    });
                    return;
                }
            }

            if(coll) {
                
                if(global.config.type == 'child') {
                    await fs.mkdir(path.join(collection_directory, collection, 'render'), { recursive: true }).catch((err) => {
                        console.log('Directory exists continue');
                    });

                    if(coll.ae_project) {
                        let ae = await fs.readFile(path.join(collection_directory, collection, 'render', coll.ae_project)).catch((err) => {
                            console.log(`After Effects Project ${coll.ae_project} not found, request from mother`);
                        });
                        if(!ae) {
                            let url = `${global.config.parent}/collection/${collection}/files/${coll.ae_project}`;
                            let ae_path = path.join(collection_directory, collection, 'render', coll.ae_project);
                            
                            await this.downloadFile(url, ae_path).catch((err) => {
                                reject({
                                    message: 'Error Dowloading file' + coll.ae_project,
                                    error: err
                                })
                            })
                        }
                    }

                    if(coll.files && Array.isArray(coll.files)) {
                        for(let file of coll.files) {
                            let raw_file = await fs.readFile(path.join(collection_directory, collection, 'render', file.path)).catch((err) => {
                                console.log(`After Effects Project ${file.path} not found, request from mother`);
                            });
                            if(!raw_file) {
                                let url = `${global.config.parent}/collection/${collection}/render/${file.path}`;
                                let file_path = path.join(collection_directory, collection, 'render', file.path);
                                
                                await this.downloadFile(url, file_path).catch((err) => {
                                    reject({
                                        message: 'Error Dowloading file' + file.path,
                                        error: err
                                    })
                                })
                            }
                        }
                    } else {
                        console.log('no files??', coll);
                        
                    }
                }

                this.init(coll).then(() => {
                    resolve(this);
                }).catch((err) => {
                    reject(err);
                })
            }
        })
    }

    public init(options: CollectionOptions) {
        return new Promise((resolve, reject) => {
            this.name = options.name;
            this.display_name = options.display_name;
            this.composition = options.composition;
            this.ae_project = options.ae_project;
            this.collection_directory = path.join(global.paths.root, (global.config.type == 'mother' ? '_collections' : '_saved_collections'), this.name);
            this.render_directory = path.join(this.collection_directory, 'render');

            // if(options.render_directory) {
            //     if(path.isAbsolute(options.render_directory)) {
            //         this.render_directory = options.render_directory;
            //     } else {
            //         this.render_directory = path.join(global.paths.root, options.render_directory);
            //     }
            // }
            this.attribute_options = options.attributes;
            this.loaded = true;

            this.formatAttributes(this.attribute_options).then(() => {
                this.genMap();
                console.log(this.permutations);
                
                
                resolve(true);
            }).catch((err) => {
                reject(err);
            })
        })
    }

    private formatAttributes(attributes: { [key:string]: AttributeOptions }) {
        return new Promise((resolve, reject) => {
            let order_indexes: number[] = [];
            let has_comp = false;

            for(let [name, attr] of Object.entries(attributes)) {

                if(attr.type != 'suffix') {
                    if(attr.order == null || order_indexes.includes(attr.order)) {
                        reject({
                            message: `Missing or duplicate order for ${name}`,
                            data: attr
                        });
                        return;
                    }
                    if(attr.type == 'comp') has_comp = true;
                    if(attr.type == 'file' && !attr.file_replacement_name) {
                        reject({
                            message: `Attribute type file missing replacement name ${name}`,
                            data: attr
                        })
                        return;
                    }
                    order_indexes.push(attr.order);
                } else {
                    if(attr.suffix_attribute == undefined || !attributes[attr.suffix_attribute]) {
                        reject({
                            message: `Missing or cannot find suffix attribute "${attr.null_attribute}"`,
                            data: attr
                        });
                        return;
                    }
                }

                if(attr.nullable) {
                    if(attr.null_attribute == undefined || !attributes[attr.null_attribute]) {
                        reject({
                            message: `Missing or cannot find nullable attribute "${attr.null_attribute}"`,
                            data: attr
                        });
                        return;
                    } else if(attr.type == 'comp') {
                        reject({
                            message: `Cannot have nullable composition`,
                            data: attr
                        });
                        return;
                    }
                }
                
                this.attributes[name] = new Attribute(this, attr);
            }

            if(!has_comp && !this.composition) {
                reject({
                    message: 'Missing composition for collection either define a global or add attribute type comp'
                });
                return;
            }

            let ordered = Object.values(this.attributes).sort((a, b) => { return a.order != undefined && b.order != undefined ? a.order > b.order ? 1 : b.order > a.order ? -1 : 0 : 0})
            let perms = 0;
            for(let attr of ordered.filter(a => a.order != undefined)) {
                // console.log(attr.name, attr.order, attr.permutations);
                let suffixes = ordered.filter(a => a.type == 'suffix' && a.suffix_attribute == attr.name);
                
                if(perms) perms *= attr.permutations;
                else perms = attr.permutations;

                this.formated_attributes.push(attr);
                if(suffixes.length) {
                    // console.log('Suffixes', suffixes.map(a => a.name));
                    this.formated_attributes = this.formated_attributes.concat(suffixes.sort((a, b) => a.suffix_order != undefined && b.suffix_order != undefined ? a.suffix_order > b.suffix_order ? 1 : b.suffix_order > a.suffix_order ? -1 : 0 : 0));
                }
            }
            this.permutations = perms;
            // console.log(this.formated_attributes);
            
            resolve(true);
        })
    }

    renderNFT(nft: RenderNFT): Promise<RenderNFT> {
        return new Promise(async (resolve, reject) => {
            let job = `${this.name}-${nft.index}`;
            let start = new Date().getTime();
            let setup_done = await this.SetupFiles(nft).catch((err) => {
                console.log(nft.index, '- Error Setting up files');
                console.log(err);
            });

            if (!setup_done) {
                reject();
                return;
            }
            this.emit('status', {
                job: job,
                status: 'Setup Done'
            } as RenderStatus)

            let render_done = await this.AERender(nft).catch((err) => {
                console.log(nft.index, '- Error Rendering');
                console.log(err);
            });

            if (!render_done) {
                reject();
                return;
            }
            this.emit('status', {
                job: job,
                status: 'Render Files Complete'
            } as RenderStatus)

            let encode_done = await this.Encode(nft).catch(() => {
                console.log(nft.index, '- Error Encoding');
            });

            if (!encode_done) {
                reject();
                return;
            }
            this.emit('status', {
                job: job,
                status: 'Encode Complete'
            } as RenderStatus)

            // let save_done = await this.saveNFT(nft).catch((err) => {
            //     console.log(nft.index, '- Save NFT error', err);
            // });

            // if (!save_done) {
            //     reject();
            //     return;
            // }

            let transpile_done = await this.Transpile(nft).catch((err) => {
                console.log(err);
            });

            if(!transpile_done) {
                reject();
                return;
            }
            this.emit('status', {
                job: job,
                status: 'Transpile Complete'
            } as RenderStatus);

            let quality = await this.quality.validateQuality(path.join(this.collection_directory, 'output', nft.index.toString())).catch((err) => {
                console.log(err);
            });

            if(!quality || quality <= 20) {
                if(quality != undefined) {
                    console.log('Quality bellow minimum allowable value');
                    
                    fs.unlink(path.join(this.collection_directory, 'output',nft.index.toString())).catch((err) => {
                        console.log('Error deleting glitched render', err);
                    });
                }
                
                reject();
                return;
            }

            let end = new Date().getTime();
            console.log(`Rendering Took ${this.msToTime(end - start)} long`);
            console.log('Writting Render List State');
            // renderedIndexes.push(nft.index);
            // fs.writeJson(path.join(paths.root, 'rendered_list.json'), renderedIndexes, (err) => {
            //     if (err) console.log(nft.index, '- Error saving render state');
            //     else console.log('Render List Saved');
            //     resolve();
            // })
            resolve(nft);
        })
    }

    SetupFiles(nft: RenderNFT) {
        return new Promise(async (resolve, reject) => {
            console.log('Setting up', nft.index);
            if (nft && nft.files) {
                await fs.remove(path.join(this.render_directory, 'main.avi')).catch((err) => {
                    console.log('Render does not exist carry on');
                });
    
                for(let file of nft.files) {
                    await new Promise((resolve, reject) => {
                        fs.copy(file.source, file.destination, {
                            overwrite: true
                        }, (err) => {
                            if (err) reject(err);
                            else resolve(true);
                        })
                    }).catch((err) => {
                        reject('Error moving ' + file.source + '\n' + err);
                    });
                }
    
                // complete continue
                console.log('Settup Complete');
                resolve(true);
            } else {
                reject();
            }
        })
    }

    AERender(nft: RenderNFT) {
        return new Promise((resolve, reject) => {
            console.log('Start Rendering', nft.index);
            if(this.ae_project) {
                let project = path.join(this.render_directory, this.ae_project);
                let output = path.join(this.render_directory, 'main.avi');
                console.log(`Command "aerender -project ${project} -comp ${nft.composition} -OMtemplate Lossless -output ${output}"`);
                const render = spawn('aerender', [
                    '-project',
                    project,
                    '-comp',
                    nft.composition,
                    '-OMtemplate',
                    'Lossless',
                    '-output',
                    output
                ]);
    
                render.stdout.on('data', (data) => {
                    if (data.includes('PROGRESS')) {
                        let reg = /\([^\d]*(\d+)[^\d]*\)/gm.exec(data);
                        if (reg) {
                            let frame = parseInt(reg[1]);
                            let percent = frame * 100 / 300;
                            if (frame > 0) process.stdout.clearLine(0);
                            if (percent >= 100) {
                                process.stdout.cursorTo(0);
                                process.stdout.write(`Rendering: ${percent.toFixed(2)}%\n`);
                            } else {
                                process.stdout.cursorTo(0);
                                process.stdout.write(`Rendering: ${percent.toFixed(2)}%`);
                            }
                        }
                    } else if (data.includes('ERROR')) {
                        reject(data.toString())
                    } else {
                        console.log(data.toString());
                    }
                });
    
                render.on('close', (code) => {
                    console.log(`Render closed with code ${code}`);
                    if(code != 0) {
                        reject();
                    } else {
                        console.log('Rendering Complete');
                        resolve(true);
                    }
                });
            }
        })
    }

    Encode(nft: RenderNFT) {
        return new Promise(async (resolve, reject) => {
            console.log('Start Encoding', nft.index);
            let output_directory = path.join(this.collection_directory, 'output', nft.index.toString());
            
            await fs.mkdir(output_directory).catch((err) => {
                console.log(err);
            })

            let file = path.join(this.render_directory, 'main.avi');
            let output = path.join(output_directory, 'video.mp4');
    
            const encoder = spawn('HandBrakeCLI', [
                '-i', file,
                '-o', output,
                '-e', 'x264',
                '-q', '20',
                '-B', '160'
            ]);
    
            let chunks: string;
            let freshChunk = false;
            encoder.stdout.on('data', (data) => {
                // console.log('DATA', data.toString());
                if (data.toString().includes('%')) {
                    freshChunk = true;
                    let lastChunk = data.toString().slice(0, data.indexOf('%') + 1);
                    let newChunk = data.toString().slice(data.indexOf('%') + 1, data.length);
                    let fullChunk = chunks + lastChunk;
                    // if(fullChunk.includes('ps,')) fullChunk = fullChunk.toString().split('ps,').shift();
                    console.log('fresh', fullChunk.toString());
                    chunks = newChunk.toString();
                } else if (freshChunk) {
                    chunks += data;
                }
            });
    
            // encoder.stderr.on('data', (err) => {
            //     console.log('ERROR', err.toString());
            // });
    
            // encoder.stderr.on('error', (err) => {
            //    console.log('ERROR', err.toString());
    
            // })
    
            encoder.on('close', (code) => {
                if (code != 0) {
                    reject();
                } else {
                    console.log('CLOSED', code);
                    resolve(true);
                }
            });
        })
    }

    Transpile(nft: RenderNFT) {
        return new Promise((resolve, reject) => {
            let output_directory = path.join(this.collection_directory, 'output', nft.index.toString());
            let file_path = path.join(output_directory, 'video.mp4');
            let gif_path = path.join(output_directory, 'thumb.gif');

            const encoder = spawn('ffmpeg', [
                '-i',  file_path,
                '-vf', 'fps=30,scale=300:-2:flags=lanczos,split[s0][s10]; [s0]palettegen=max_colors=128:reserve_transparent=0[p]; [s10][p]paletteuse',
                '-y', gif_path
            ]);

            let chunks;
            let freshChunk = false;
            encoder.stdout.on('data', (data) => {
                console.log('DATA', data.toString());
            });

            // encoder.stderr.on('data', (err) => {
            //     console.log('ERROR', err.toString());
            // });

            // encoder.stderr.on('error', (err) => {
            //    console.log('ERROR', err.toString());

            // })

            encoder.on('close', (code) => {
                if (code != 0) {
                    console.log('Closed With Error code ', code);
                    reject('Error generating gif');
                } else {
                    console.log('CLOSED', code);
                    resolve(true);
                }
            });
        })
    }

    // mintNFT(nft: RenderNFT, number: number) {
    //     return new Promise(async (resolve, reject) => {
    //         let user = 'tobenwigwe';
    //         let collection_name = this.name;
    //         let schema_name = this.name;
    //         let output_directory = path.join(this.collection_directory, 'output', nft.index.toString());

    //         let token_name = `Monumintal #${number}`;
    //         console.log(token_name);
            
    //         let video_path = path.join(output_directory, 'video.mp4');
    //         let thumb_path = path.join(output_directory, 'thumb.gif');
    //         let meta_data = nft.attributes;
    //         let video_buffer = await fs.readFile(video_path).catch(() => {
    //             console.log('Error reading file', video_path);
    //         });

    //         let thumb_buffer = await fs.readFile(thumb_path).catch(() => {
    //             console.log('Error reading file', thumb_path);
    //         })
    //         if(video_buffer && video_buffer instanceof Buffer && thumb_buffer && thumb_buffer instanceof Buffer) {
    //             let ipfs = await this.ipfs.init().catch((err: any) => {
    //                 console.log(err);
    //             })
                
    //             if(ipfs) {
    //                 const video_result = await ipfs.add({
    //                     path: '/file/video.mp4',
    //                     content: new Uint8Array(video_buffer),
    //                     pin: true
    //                 })
    //                 .catch((err : any) => {
    //                     console.log('IPFS ERROR', err);
    //                     reject(err)
    //                 })
                    
    //                 //let thumbnailBuffer = await sharp(data).resize({ width: 500 }).toBuffer();
    //                 const thumb_result = await ipfs.add({
    //                     path: '/file/image.png',
    //                     content: new Uint8Array(thumb_buffer),
    //                     pin: true
    //                 })
    //                 .catch((err : any) => {
    //                     console.log('IPFS THUMBNAIL ERROR', err);
    //                     reject(err)
    //                 })

    //                 if(video_result && thumb_result) {
    //                     console.log("FILE UPLOADED: ", video_result.cid.toString());
    //                     console.log("THUMBNAIL UPLOADED: ", thumb_result.cid.toString());

    //                     await this.ipfs.backupPin(video_result.cid.toString())
    //                     await this.ipfs.backupPin(thumb_result.cid.toString())

    //                     let immutable_data : any[] = [];
    //                     meta_data['name'] =  `Monumintal DC #${number}`;
    //                     meta_data['file'] = thumb_result.cid.toString();
    //                     meta_data['video'] = video_result.cid.toString();

    //                     for( let [key, value] of Object.entries(meta_data) ) {
    //                         immutable_data.push(this.to_ATTRIBUTE_MAP(key, value, 'string'));
    //                     }

    //                     console.log(nft.index, immutable_data);
                        
    //                     let ASSET_DATA: any = {
    //                         authorized_minter: user,
    //                         collection_name: collection_name,
    //                         schema_name: schema_name,
    //                         encrypted: 0,
    //                         edition_id: -1,
    //                         royalties: [],
    //                         immutable_data,
    //                         mutable_data: [],
    //                         tokens_to_back: []
    //                     };

    //                     console.log('MINT', ASSET_DATA);
                        

    //                     resolve(true);

    //                     this.contract.pushTransaction({
    //                         account: 'wire.nft',
    //                         name: 'mintasset',
    //                         actor: user,
    //                         data: ASSET_DATA,
    //                         permission: 'owner'
    //                     }).then((data: any) => {
    //                         // console.log('DATA', data);
    //                         if(data && data.transaction_id) {
    //                             let asset_id = data.processed.action_traces[0].inline_traces[0].inline_traces[0].act.data.asset_id
    //                             ASSET_DATA.asset_id = asset_id;
                                
    //                             let storeData = {
    //                                 token_id: asset_id,
    //                                 meta_data: {
    //                                     asset_id: asset_id,
    //                                     schema_name: collection_name,
    //                                     collection_name: collection_name,
    //                                     encrypted: 0,
    //                                     minter: user,
    //                                     owner: user,
    //                                     data: meta_data,
    //                                     royalties: [],
    //                                     mint_index: null,
    //                                     editions_id: -1,
    //                                     minted: new Date(),
    //                                     forsaleminted: -new Date().getTime(),
    //                                     forsalelisting: 0,
    //                                 }
    //                             }
    //                             console.log(storeData);
                                
    //                             // this.fb.addNftStore(storeData);

    //                         }
    //                     }).catch((err) => {

    //                     })
    //                 } else {
    //                     console.log('No CID Results', nft.index);
    //                     reject('No CID Results');
    //                 }
    //             } else {
    //                 console.log('No IPFS');
    //                 reject('No IPFS');
    //             }
    //         } else {
    //             console.log('Files not found for', nft.index);
    //             reject('Files not found for');
    //         }
    //     })    
    // }

    private genMap(reduced?: Attribute[], attributes?: AttributeSelection) {
        let target: Attribute | undefined;
        let leftover: Attribute[] = [];

        if(reduced != undefined) {
            target = reduced[0];
            leftover = reduced.slice(1, reduced.length);
        } else {
            target = this.formated_attributes[0];
            leftover = this.formated_attributes.slice(1, this.formated_attributes.length);
        }

        if(target) {
            let ops: AttributeOption[] = target.nullable ? ([{name: 'null', label: 'null'}]).concat(target.options) : target.options;
            for(let option of ops) {
                let tmp: AttributeSelection = {};
                tmp[target.name] = {
                    selected: option,
                    attribute: target
                }
                this.genMap(leftover, attributes ? Object.assign(tmp, attributes) : tmp);
            }
        } else if (attributes) {
            let mapArr: string[] = [];
            let tmp: RenderNFT = {
                index: nft_index,
                map: '',
                files: [],
                composition: '',
                attributes: {}
            }
            // console.log('New Attributes');
            
            for(let attr of this.formated_attributes) {
                // SETUP MAP
                let name = attr.name;
                let { selected, attribute } = attributes[name];
                // console.log(name, selected, attribute.name, attribute.suffix_attribute ? attributes[attribute.suffix_attribute].selected : 'no_suf', (attribute.nullable && selected != 'null'), (attribute.type == 'suffix' && attribute.suffix_attribute != undefined && attributes[attribute.suffix_attribute].attribute.nullable && attributes[attribute.suffix_attribute].selected != 'null'));
                // mapArr.push(selected);
                if(attribute.nullable && selected.name == 'null' || (attribute.type == 'suffix' && attribute.suffix_attribute != undefined && attributes[attribute.suffix_attribute].attribute.nullable && attributes[attribute.suffix_attribute].selected.name == 'null') ) {
                    mapArr.push('null');
                } else {
                    mapArr.push(selected.name);
                }

                tmp.attributes[attribute.label] = attribute.nullable && selected.name == 'null' ? 'None' : selected.label;
                if(attribute.type != 'suffix') {
                    let suffixes = this.formated_attributes.filter(a => a.type == 'suffix' && a.suffix_attribute == name).sort((a,b) => { return  a.suffix_order != undefined && b.suffix_order != undefined ? a.suffix_order > b.suffix_order ? 1 : b.suffix_order > a.suffix_order ? -1 : 0 : 0 });
                    let nullables = this.formated_attributes.filter(a => a.nullable && a.null_attribute == name).sort((a,b) => { return  a.null_order != undefined && b.null_order != undefined ? a.null_order > b.null_order ? 1 : b.null_order > a.null_order ? -1 : 0 : 0 });
                    
                    if(!attribute.nullable || (attribute.nullable && selected.name != 'null')) {
                        if(attribute.type == 'file' && attribute.file_extension != undefined) {
                            let attribute_source_directory = this.collection_directory;
                            if(attribute.file_source_directory) {
                                attribute_source_directory = path.join(this.collection_directory, attribute.file_source_directory)
                            }
                            let attribute_dest_directory = this.render_directory;
                            if(attribute.file_destination_directory) {
                                attribute_dest_directory = path.join(this.render_directory, attribute.file_destination_directory);
                            }

                            let file_suffixes = suffixes.map(a => attributes[a.name].selected.name).join('_');
                            let file_nullables = nullables.filter(a => attributes[a.name].selected.name == 'null').map(a => `no${a.name}`).join('_');
                            let file = `${selected.name}${file_suffixes.length ? `_${file_suffixes}` : ''}${file_nullables.length ? `_${file_nullables}` : ''}.${attribute.file_extension}`;
                            tmp.files.push({
                                source: path.join(attribute_source_directory, file),
                                destination: path.join(attribute_dest_directory, (attribute.file_replacement_name != undefined ? `${attribute.file_replacement_name}.${attribute.file_extension}` : file))
                            });
                        } else if(attribute.type == 'comp') {
                            let comp_suffixes = suffixes.map(a => attributes[a.name].selected.name).join('_');
                            let comp_nullables = nullables.filter(a => attributes[a.name].selected.name == 'null').map(a => `no${a.name}`).join('_');
                            let comp = `${selected.name}${comp_suffixes.length ? `_${comp_suffixes}` : ''}${comp_nullables.length ? `_${comp_nullables}` : ''}`;
                            if(tmp.composition == '') tmp.composition = comp
                        }
                    }
                }
                // SETUP NFT
            }

            let map = tmp.map = mapArr.join('_');
            // console.log(map);
            
            if(!this.attribute_map[map]) {
                this.attribute_map[map] = tmp;
                this.index_map[nft_index] = map;
                nft_index++;
            }
        }
    }

    pullNFTS(amount: number) {
        // let stack = 0;
        // let max_stack = 20;
        let nfts: RenderNFT[] = [];
        for(let i = 0; i < amount; i++) {
            let nft = this.pullNFT();
            if(nft && !this.pulled_indexes.includes(nft.index) && !this.minted_indexes.includes(nft.index) && !this.rendered_indexes.includes(nft.index)) {
                this.pulled_indexes.push(nft.index);
                nfts.push(nft);
            }
        }
        return nfts;
    }

    pullNFT() {
        let mapArr: string[] = [];
        // console.log('New Attributes');
        
        let attributes: AttributeSelection = {};

        for(let attribute of this.formated_attributes) {
            // SETUP MAP
            let name = attribute.name;
            let ops: AttributeOption[] = attribute.nullable ? ([{name: 'null', label: 'null'}]).concat(attribute.options) : attribute.options;
            // console.log(name, index, attribute.standard_deviation);
            let selected = ops[Math.floor(ops.length * this.gausianRand(1 + (attribute.standard_deviation != undefined ? attribute.standard_deviation : 0)))];
            attributes[name] = {
                selected,
                attribute
            }
        }

        for(let attr of this.formated_attributes) {
            // SETUP MAP
            let name = attr.name;
            let { selected, attribute } = attributes[name];
            
            // console.log(name, selected, attribute.name, attribute.suffix_attribute ? attributes[attribute.suffix_attribute].selected : 'no_suf', (attribute.nullable && selected != 'null'), (attribute.type == 'suffix' && attribute.suffix_attribute != undefined && attributes[attribute.suffix_attribute].attribute.nullable && attributes[attribute.suffix_attribute].selected != 'null'));
            // mapArr.push(selected);
            if(attribute.nullable && selected.name == 'null' || (attribute.type == 'suffix' && attribute.suffix_attribute != undefined && attributes[attribute.suffix_attribute].attribute.nullable && attributes[attribute.suffix_attribute].selected.name == 'null') ) {
                mapArr.push('null');
            } else {
                mapArr.push(selected.name);
            }
            // SETUP NFT
        }

        let map = mapArr.join('_');
        console.log(map);
        return this.getNFT(map);
    }

    getNFT(indexMap: number | string) {
        let NFT;
        if (typeof indexMap == 'string' && this.attribute_map[indexMap]) {
            NFT = this.attribute_map[indexMap];
        } else if (typeof indexMap == 'number' && this.attribute_map[this.index_map[indexMap]]) {
            NFT = this.attribute_map[this.index_map[indexMap]];
        }

        if (NFT != undefined) {
            return NFT;
        } else {
            console.log('NFT NOT FOUND');
            return;
        }
    }

    msToTime(duration: number) {
        let milliseconds: number = Math.floor((duration % 1000) / 100),
            seconds: any = Math.floor((duration / 1000) % 60),
            minutes: any = Math.floor((duration / (1000 * 60)) % 60),
            hours: any = Math.floor((duration / (1000 * 60 * 60)) % 24);
    
        hours = (hours < 10) ? "0" + hours : hours;
        minutes = (minutes < 10) ? "0" + minutes : minutes;
        seconds = (seconds < 10) ? "0" + seconds : seconds;
    
        return hours + ":" + minutes + ":" + seconds + "." + milliseconds;
    }

    to_ATTRIBUTE_MAP(key: string, value: string, type: string) {
        let newType
        let newValue

        switch (type) {
            case 'bool':
                newType = "uint8"
                newValue = value ? 1 : 0
                break;

            case 'float':
                newType = "float"
                newValue = value
                break;

            case 'int':
                newType = "uint64"
                newValue = +value
                break;

            case 'string':
            case 'image':
            case 'file':
                newType = "string"
                newValue = value
                break;

            default:
                newType = type
                newValue = value
                break;
        }
        return { "key": key, "value": [newType, newValue] }
    }

    to_FORMAT(name: string, type: string) {
        return { "name": name, "type": type }
    }

    private gausianRand(iterations = 4) {
        let randSum = 0;
        for (let i = 0; i < iterations; i++) {
            randSum += Math.random();
        }
    
        let randMean = (randSum * 2) / iterations;
        return Math.abs(randMean - 1);
    }

    async downloadFile(fileUrl: string, outputLocationPath: string) {
        const writer = fs.createWriteStream(outputLocationPath);
      
        return axios({
          method: 'get',
          url: fileUrl,
          responseType: 'stream',
        }).then(response => {
      
          //ensure that the user can call `then()` only when the file has
          //been downloaded entirely.
      
          return new Promise((resolve, reject) => {
            response.data.pipe(writer);
            let error: any = null;
            writer.on('error', err => {
              error = err;
              writer.close();
              reject(err);
            });
            writer.on('close', () => {
              if (!error) {
                resolve(true);
              }
              //no need to call the reject here, as it will have been called in the
              //'error' stream;
            });
          });
        });
    }
}

interface AttributeSelection {
    [key:string]: {
        selected: AttributeOption,
        attribute: Attribute
    };
}

export interface RenderNFT {
    index: number;
    map: string;
    files: FileMove[];
    composition: string;
    attributes: {
        [key:string]: string;
    }
}

interface FileMove {
    source: string;
    destination: string;
}

interface ProccessedNFT {
    index: number;
}