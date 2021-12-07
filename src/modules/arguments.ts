const parser = require('args-parser');
import path from 'path';

export class Arguments {
    pulls: number = 1;
    output: string = path.join(global.paths.root, 'output');
    pull_render: boolean = false;
    other: boolean = false;
    pull_dest: string = global.paths.root;
    collection: string = path.join(global.paths.root, 'collection.json');
    source?: string;
    specific_nft?: string | number;
    pull_split?: number;

    constructor() {
        const args = parser(process.argv);

        for (let [key, value] of Object.entries(args)) {
            switch (key) {
                case 'pull':
                case 'pulls':
                case 'p':
                    if (typeof value == 'number' && value) {
                        this.pulls = value;
                    }
                    break;
                case 'collection':
                case 'coll':
                case 'c':
                    if (typeof value == 'string' && value != '') {
                        if (path.isAbsolute(value)) {
                            this.collection = path.resolve(value);
                        } else {
                            this.collection = path.join(__dirname, value);
                        }
                    } else {
                        console.log(`Invalid output path "${value}" using "${this.collection}" instead.`);
                    }
                    break;
                case 'source':
                case 'src':
                case 's':
                    if (typeof value == 'string' && value != '' && (value.includes('/') || value.includes('.json'))) {
                        if (path.isAbsolute(value)) {
                            this.source = path.resolve(value);
                        } else {
                            this.source = path.join(global.paths.root, value);
                        }
                    } else {
                        console.log(`Invalid Source path "${value}" ignoring option.`);
                    }
                    break;
                case 'nft':
                case 'NFT':
                case 'n':
                    if (typeof value == 'string' || typeof value == 'number') {
                        this.specific_nft = value;
                    } else {
                        console.log(`Invalid NFT option ${value} ignoring`);
                    }
                    break;
                case 'output':
                case 'o':
                    if (typeof value == 'string' && value != '') {
                        if (path.isAbsolute(value)) {
                            this.output = path.resolve(value);
                        } else {
                            this.output = path.join(__dirname, value);
                        }
                    } else {
                        console.log(`Invalid output path "${value}" using "${this.output}" instead.`);
                    }
                    break;
                case 'render':
                case 'r':
                    if (value != undefined || value) this.pull_render = true;
                    break;
                case 'pull-dest':
                case 'pull-destination':
                case 'pd':
                    if (typeof value == 'string' && value != '') {
                        if (path.isAbsolute(value)) {
                            this.pull_dest = path.resolve(value);
                        } else {
                            this.pull_dest = path.join(global.paths.root, value);
                        }
                    } else {
                        console.log(`Invalid Pull destination path "${value}" using "${this.pull_dest}" instead.`);
                    }
                    break;
                case 'split-pulls':
                case 'split':
                case 'sp':
                    if (typeof value == 'number' && value > 1) {
                        this.pull_split = value;
                    }
                    break;
                case 'other':
                    if (value) this.other = true;
                    break;
                case 'dev':
                case 'd':
                    console.log('Enable Development Mode');
                    global.config.type = 'child';
                    if(value && typeof value == 'number') {
                        global.config.child_name += '_' + value.toString()
                        global.config.port+=value;
                    }
                    break;
                default:
                    console.log('No options for', key);
            }
        }
    }
}