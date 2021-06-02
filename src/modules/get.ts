import { Express, Request, Response } from 'express';
import { DataBase } from './database';

import fs from 'fs';

export class GET {
    db: DataBase;
    constructor(private app: Express) {
        this.db = new DataBase();
        this.app.get("*", (req, res) => {
            this.proccess(req, res);
        })
    }

    async proccess(req: Request, res: Response) {
        // split the request domain
        if(req && res) {
            // var domain = req.get('host').split(':')[0];
    
            // split url into array eg: domain.com/account/settings -> ["account", "settings"] 
            var urlArr = req.originalUrl.split('?')[0].replace(/^\/+|\/+$/g, '').split('/');
            // parse get peramiters
            var GET: any = false;
            if(req.originalUrl.split('?').length > 1){
                GET = {};
                req.originalUrl.split('?')[1].split('&').forEach((keyVal)=>{
                    let splitKey: any = keyVal.split('=');
                    GET[splitKey[0]] = !isNaN(splitKey[1]) ? Number(splitKey[1]) : decodeURI(splitKey[1]);
                });
            }
    
            // http or https
            var protocol = req.protocol;
            // load clinet details
    
            // res.send('ok');

            console.log({
                urlArr,
                GET,
                protocol
            })

            switch(urlArr[0]) {
                case 'exchange': 
                    if(GET.symbol) {

                        let date = new Date();
                        let milli = date.getTime();
                        let hour = (date.getTime() - Math.floor(date.getTime() % 3600000));

                        let interval = GET.interval ? GET.interval : '1';
                        let filename = hour + "_" + GET.symbol + "_" + interval + ".json"
                        console.log(filename)

                        
                        const path = global.paths.cache + "/" + filename         

                        if (fs.existsSync(path) && !GET.force) {
                            fs.readFile(path, 'utf8' , (err: any, data: string) => {
                            if (err) {
                                console.error(err)
                                return
                            }
                              res.send(JSON.parse(data))
                            })
                        } else {
                            let exchange: any = await this.db.getRow(`SELECT * FROM exchanges WHERE symbol = "${GET.symbol}"`);
                            console.log(exchange);
                            
                            if(exchange) {
                                let result = await this.db.query(`SELECT * FROM ${exchange.table_name} t WHERE t.interval LIKE "%${interval}%"`);
                                fs.writeFile(path, JSON.stringify(result), (err) => {
                                    console.log(err);
                                    
                                })

                                console.log(result);
                                
                                res.send(result);


                            } else {
                                res.send('no data')
                            }
                        }

                        let endMilli = new Date().getTime();
                        console.log('Miliseconds: ', endMilli - milli);
                        
                    }
                    break;
                default:
                    console.log('Un');
                    
            }
        }
    }
}