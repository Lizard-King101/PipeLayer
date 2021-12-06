import express, { Express, Request, Response } from 'express';
import { Database } from './database';
import path from 'path';
import fs from 'fs-extra';
import mime from 'mime';

export class Get {
    db: Database;
    constructor(private app: Express) {
        this.db = new Database();
        this.app.get("*", (req, res) => {
            this.proccess(req, res);
        });

        console.log('GET', global.config.type);
        
        // if(global.config.type == 'mother') {
        //     app.use(express.static(global.paths.root + '_collecitons'))
        // }
    }

    async proccess(req: Request, res: Response) {
        // split the request domain
        if(req && res) {
            // var domain = req.get('host').split(':')[0];
    
            // split url into array eg: domain.com/account/settings -> ["account", "settings"] 
            var urlArr = req.originalUrl.split('?')[0].replace(/^\/+|\/+$/g, '').split('/');
            // parse get peramiters
            var GET: any = req.query;
    
            // http or https
            var protocol = req.protocol;
            // load clinet details
    
            // res.send('ok');

            // console.log({
            //     urlArr,
            //     GET,
            //     protocol
            // })

            if(global.config.type == 'mother') {
                let action = urlArr.shift();
                switch(action) {
                    case 'collection':
                        let file_path = path.join(global.paths.root, '_collections', ...urlArr);
                        console.log('Load', file_path);
                        
                        let exists = await fs.readFile(file_path).catch((err) => {
                            res.status(500).json({
                                message: 'Error loading requested file',
                                error: err
                            });
                        })
                        if(exists != undefined) {
                            console.log('File Exists');
                            
                            try {
                                res.setHeader('Content-disposition', 'attachment; filename=' + urlArr.pop());
                                let mimetype = mime.lookup(file_path);
                                console.log(mimetype);
                                
                                res.setHeader('Content-type', mimetype + ";charset=UTF-8");
                                let stat = fs.statSync(file_path);
                                res.setHeader('Transfer-Encoding', 'chunked');
                                let readStream = fs.createReadStream(file_path);
                                readStream.pipe(res)
                            } catch (err) {
                                res.status(500).json({
                                    message: 'Error loading requested file',
                                    error: err
                                });
                            }
                        }
                        break;
                    default:
                        res.status(500).send(`No action "${action}" found`);
                }
            } else {
                res.status(500).send('Cannot request from child node');
            }
        }
    }
}