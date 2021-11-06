import { Express, Request, Response } from "express";

export class Post {
    constructor(private app: Express) {
        this.app.post('*', (req, res) => {
            this.proccess(req, res);
        })
    }

    proccess(req: Request, res: Response) {
        // let domain = req.get('host').split(':')[0];
        let urlArr = req.originalUrl.replace(/^(\/)/, '').split('/');
        let protocol = req.protocol;
        // let cookies = parseCookies(req);
        let GET: any = req.query;
        let POST = req.body;
        let action = urlArr[0];
        let options = {
            protocol,
            urlArr,
            POST,
            GET,
            action
        }

        console.log(options);
        
        res.send({ok: true});
    }
}