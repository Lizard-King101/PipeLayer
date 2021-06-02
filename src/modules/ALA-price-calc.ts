const axios = require('axios');
import { DataBase } from './database';

export class priceCalc {
    db: DataBase;

    constructor() {
        this.db = new DataBase();
    }

    async updateBalance() {
        let list = await axios.get('https://hypertestapi.alacritys.net/v1/chain/get_table_rows?code=alaswap&table=exchanges&limit=99&scope=alaswap&json=true')
        let exchanges = list.data.rows
        let index = 0
    
        let date = new Date();
        let minutes = (date.getTime() - Math.floor(date.getTime() % 60000));
        let intervals : any= {
            "1": false,
            "5": false,
            "10": false,
            "30": false,
            "60": false,
            "1440": false
        }
    
        for(let key of Object.keys(intervals)) {
            let int = parseInt(key) * 60000;
            // console.log(int, minutes % int);
            if(minutes % int == 0) intervals[key] = true;
        }
    
        let intervalString = Object.keys(intervals).filter(k => intervals[k]).join(',');
    
        // console.log(minutes);
    
        // console.log(intervals);
        // console.log(intervalString)
    
        for(let ex of exchanges) {
            let account = ex.account
            let token = ex.tok_contract
            let symbol = ex.tok_symbol.substr(2)
            let tokBalance = this.toToken(await this.getBalance(token, account, symbol))
            const alaBalance = this.toToken(await this.getBalance("alaio.token", account, "ALA"))
            const invariant = tokBalance['value'] * alaBalance['value']
            const alaPoolAfter = alaBalance['value'] + 1
            const valueAfter = invariant / alaPoolAfter
            const tokReturn = tokBalance['value'] - valueAfter
            const fTok = this.toString({'value': tokReturn, 'symbol': tokBalance['symbol'], 'precision': tokBalance['precision']})
    
            // console.log(token, tokBalance['value'], alaBalance['value'], fTok)
            let exchange: any = await this.addExchanges(symbol) 
            // console.log(exchange)
            index++;
    
            let data = {
                value: 1 / tokReturn,
                date: date.toISOString().slice(0, -1),
                interval: intervalString
            } 
            let insert = await this.db.insert(exchange.table_name, data)
            // console.log(data, insert)
             
            /*
                value, date, interval
    
                {1/xr, date, "1,5,10,30"}
                insert(exchange.table_name, data)
            */
        }
    }
    
    async getBalance(token: string, account: string, symbol: string) {
        let responce = await axios.get("https://hypertestapi.alacritys.net/v1/chain/get_currency_balance?code="+ token +"&account=" + account + "&symbol=" + symbol)
        if(responce.data.length) {
            return responce.data[0]
        } else {
            return "0.0000 " + symbol
        }
    }
    
    toToken(string: string) {
      let valueSymbol = string.split(" ")
      let precision = (valueSymbol[0].split(".")[1]).length
      let token = {
        'value': parseFloat(valueSymbol[0]),
        'symbol': valueSymbol[1],
        'precision': precision
      }
      return token
    }
    
    toString(token: { value: any; symbol: any; precision: any; }) {
        if (token.value != null && token.symbol != null && token.precision != null) {
            return token.value.toFixed(token.precision) + " " + token.symbol
        }
    }
    
    async addExchanges(symbol: string) {
        let table_name = symbol.toLowerCase() + "_to_ala"
        let data = await this.db.getRow(`SELECT * FROM exchanges WHERE table_name = "${table_name}"`);
        // console.log(data);
        if (!data) {
            let sql = "CREATE TABLE `alacrity_price_history`.`"+table_name+"` ( `id` INT NOT NULL AUTO_INCREMENT , `value` VARCHAR(120) NOT NULL , `date` DATETIME NOT NULL , `interval` VARCHAR(24) NOT NULL , PRIMARY KEY (`id`)) ENGINE = InnoDB;";
            let result1 = await this.db.query(sql).catch((error: any) => {console.log('table already exists')})
            data = {
              symbol, 
              table_name
            }
            let result = await this.db.insert("exchanges", {symbol, table_name});
            // console.log(result1)
        }
        return data
    }
}