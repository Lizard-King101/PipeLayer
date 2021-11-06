import { JsonRpc, RpcError, Api } from 'eosjs';
import { JsSignatureProvider } from 'eosjs/dist/eosjs-jssig';
import { TextDecoder, TextEncoder } from 'text-encoding';
const fetch = require('node-fetch');

export class Contract {
    AIRWIRE_ACTIVE_PRIVATE
    API_ENDPOINT

    private endpoint : string = "https://wire.siliconswamp.info";

    constructor(){
        let { AIRWIRE_ACTIVE_PRIVATE, API_ENDPOINT } = global.config

        this.AIRWIRE_ACTIVE_PRIVATE = AIRWIRE_ACTIVE_PRIVATE
        this.API_ENDPOINT = API_ENDPOINT
    }

    getRows(options : any): Promise<GetRowData>{
        let rpc : JsonRpc = new JsonRpc(this.endpoint, { fetch });

        return new Promise(async (res, rej) => {
            let defaults : any = {
                scope: "wire.users", 
                contract: "wire.users", 
                limit: 9999, 
                index: 1,
                reverse: false
            };
            ['scope', 'contract', 'limit', 'index', 'reverse'].forEach((key : any) => {
                if (!options.hasOwnProperty(key)) options[key] = defaults[key]}
            );     
                  
            try {
                let result : GetRowData = await rpc.get_table_rows({
                    json: true,
                    code: options.contract,
                    scope: options.scope ? options.scope : options.contract,
                    table: options.table,
                    index_position: options.index_position,
                    limit: options.limit,
                    lower_bound: options.lower_bound,
                    upper_bound: options.upper_bound,
                    key_type: options.key_type,
                    reverse: options.reverse
                });
                // console.log(result);
                res(result);
            } catch (e) {
                console.log('\nCaught exception on get_table_rows: ', e);
                if (e instanceof RpcError) rej(JSON.stringify(e.json, null, 2));
            }
        })
    }

    pushTransaction(options: TransactionOptions){
        return new Promise(async (res, rej) => {
            
            let { account, name, actor, data, permission  } = options;

            let actions : any = [{
                account: account,
                name: name,
                authorization: [{
                    actor: actor,
                    permission: permission ? permission : 'active'
                }],
                data: data
            }]
            
            try {
                const result = await this.getAPI().transact(
                    { actions }, 
                    { blocksBehind: 3, expireSeconds: 3600 }
                );

                // console.log(result);
                res(result);
            } catch (e) {
                console.log('\nCaught exception on transact: ' + e, options);
                if (e instanceof RpcError)
                    rej(JSON.stringify(e, null, 2));
                else rej(JSON.stringify(e))
            }
        })
    }

    pushTransactions(options: TransactionOptions | TransactionOptions[]){
        return new Promise(async (res, rej) => {
            let actions = []

            if(Array.isArray(options)) {
                for(let option of options) {
                    let { account, name, actor, data, permission  } = option;
                    actions.push({
                        account: account ? account : 'wire.nft',
                        name: name,
                        authorization: [{
                            actor: actor,
                            permission: permission ? permission : 'active'
                        }],
                        data: data
                    })
                }
            } else {
                let { account, name, actor, data, permission  } = options;
                actions.push({
                    account: account ? account : 'wire.nft',
                    name: name,
                    authorization: [{
                        actor: actor,
                        permission: permission ? permission : 'active'
                    }],
                    data: data
                })
            }
            
            try {
                const result = await this.getAPI().transact(
                    { actions }, 
                    { blocksBehind: 3, expireSeconds: 3600 }
                );

                // console.log(result);
                res(result);
            } catch (e) {
                console.log('\nCaught exception on transact: ' + e, options);
                if (e instanceof RpcError)
                    rej(JSON.stringify(e, null, 2));
                else rej(JSON.stringify(e))
            }
        })
    }

    getAPI(key? : string){
        let signatureProvider : JsSignatureProvider = new JsSignatureProvider([ key ? key : this.AIRWIRE_ACTIVE_PRIVATE ]);
        let rpc : JsonRpc = new JsonRpc(this.API_ENDPOINT, { fetch });
        let api = new Api({rpc, signatureProvider, textDecoder : new TextDecoder(), textEncoder : new TextEncoder()});
        return api
    }
}

export interface GetRowData {
    rows : any[],
    more : boolean,
    next_key : string
}

export interface TransactionOptions {
    account?: string;
    name: string;
    actor: string;
    data: any;
    permission?: string
}