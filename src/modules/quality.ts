import { spawn } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import { ungzip } from 'node-gzip';
import parse from 'xml-parser';
import * as asciichart from 'asciichart';

export class QualityControl {
    constructor() {

    }

    validateQuality(directory: string): Promise<number> {
        return new Promise(async (resolve, reject) => {
            let report = await this.generateReport(directory).catch((err) => {
                reject(err);
                return;
            });

            if(report) {
                let report_data = await this.openReport(directory).catch((err) => {
                    console.log(err);
                });
    
                if(report_data) {
                    // console.log('DATA', data);

                    let json = await this.readReport(report_data).catch((err) => {
                        console.log(err);
                    });
    
                    if(json) {
                        // console.log('JSON', json);

                        fs.writeJSON(path.join(directory, 'report.json'), json).catch((err) => {
                            console.log('Error saving report.json');
                        });
    
                        let data: { [key:string]: number } = {};
                        let graph: number[] = [];
                        let quality = 0;
    
                        for(let child of json.root.children) {
                            if(child.name == 'frames' && child.children.length) {
                                let last_frame: { [key:string]: number; } | undefined;
                                
                                for(let frame of child.children) {
                                    if(frame.attributes.media_type == "video") {
                                        let values: { [key:string]: number; } = {}
                                        let time_stamp = frame.attributes.pkt_pts_time;
        
                                        for(let tag of frame.children) {
                                            if(tag.name == 'tag') {
                                                values[tag.attributes.key] = parseFloat(tag.attributes.value);
                                            }
                                        }
        
                                        if(last_frame) {
                                            let dif = Math.abs(last_frame['lavfi.signalstats.YDIF'] - values['lavfi.signalstats.YDIF']);
                                            if(dif > quality) quality = dif;
                                        }
        
                                        // console.log(time_stamp, values);
                                        last_frame = values;
                                        data[time_stamp] = values['lavfi.signalstats.YDIF'];
                                        if(values['lavfi.signalstats.YDIF'] != 0) graph.push(values['lavfi.signalstats.YDIF']);
                                    }
                                }
                            }
                        }
    
                        console.log(data, graph);
                        

                        let smol_graph: number[] = [];
                        for(let i = 0; i < Math.floor(graph.length / 4); i++) {
                            let offset = Math.floor(i * 4);
                            smol_graph.push(graph[offset]);
                        }
                        let min = Math.min(...graph);
                        let max = Math.max(...graph);
    
                        let mapped_max = max - min;
                        let quality_percent = 100 - (quality * 100 / mapped_max);

                        try {
                            let graph_str = asciichart.plot(smol_graph)
                            console.log(graph_str);
                        } catch(err) {
                            console.log('Graph print Error', err);
                        }

                        console.log(`Quality: ${quality_percent.toFixed(4)}`);
                        
                        resolve(quality_percent);
                        // await this.delay(3000);
                    } else {
                        reject('Json error');
                    }
                } else {
                    console.log('NO DATA');
                    reject('no data found');
                }
            }
        })
    }

    generateReport(directory: string) {
        return new Promise(async (resolve, reject) => {
            // console.log('GENERA');
            let video_path = path.join(directory, 'video.mp4');
            let report_path = path.join(directory, 'video.qctools.xml.gz');

            let exists = await fs.stat(video_path).catch((err) => {
                console.log('File does not exist', err);
            });

            if(exists) {
                const qcli = spawn('qcli', [
                    '-i', video_path,
                    '-o', report_path,
                    '-y'
                ]);
        
                qcli.stdout.on('data', (data) => {
                    console.log(data.toString());
                });
    
                qcli.on('close', (code) => {
                    if(code == 0) {
                        console.log('Closed succesfully');
                        resolve(true);
                    } else {
                        console.log(code, 'Error close');
                        reject('Error generating QCtools report');
                    }
                })
            } else {
                reject(`file does not exist: ${video_path}`);
            }
        })
    }

    readReport(data: Buffer): Promise<parse.Document> {
        return new Promise((resolve, reject) => {
            let obj = parse(data.toString());
            resolve(obj);
        })
    }


    openReport(directory: string): Promise<void | Buffer> {
        return new Promise(async (resolve, reject) => {
            let report_path = path.join(directory, 'video.qctools.xml.gz');

            let exists = await fs.readFile(report_path).catch((err) => {
                console.log('Error opening GZ file:', report_path);
            });

            if(exists) {
                const data = await ungzip(exists).catch((err) => {
                    console.log('GZ ERROR:', err);
                });

                if(data) {
                    resolve(data);
                } else {
                    reject('GZ data error');
                }
            } else {
                reject('Not found');
            }
        })
    }


    async delay(ms: number) {
        return new Promise((resolve) => {
            setTimeout(() => {
                resolve(true);
            }, ms);
        })
    }
}

