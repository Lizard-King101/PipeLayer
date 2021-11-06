# Render Pipeline

this project is for dynamically putting After effects projects together and Rendering the project then Encoding the raw video into a workable `MP4` file. This is a alpha version of the pipeline and will later be built for dynamic NFT projects.

## Subscripts

* `rename.bat`

place this file into a `image sequence` folder to quickly mas rename image files.

## Start

Install dependencies
```
npm install
```

Start script
```
npm start
```

## Arguments

Running script with arguments `npm start -- -p=300`

must have the `--` between arguments and start

Argument | Description | Example | Alias
--- | --- | --- | ---
`-pulls` | set how many pulls you want to load | `-pull=300` | `-pull` , `-p`
`-souce` | path to a json file containing an array of indexes or asset property string. Using `-source` argument overides the `-pulls` argument | `-src=list.json` | `-src` , `-s`
`-nft` | specify a NFT to render along with pulls. | `-nft=12374` , `-n=a01_ob_cl02_m_har_v2_g_sgold` | `-NFT` , `-n`
`-output` | specify a directory for output of rendered NFTs | `-o=nfts` | `-o`
`-render` | If used with `-pulls` argument starts rendering the pulled NFTS. | | `-r`
`-pull-destination` | If not rendering pulls you can specify a directory to save the file(s) | `-pd=lists` | `-pull-dest` , `-pd`
`-split-pulls` | If not rendering pulls this argument defines how many file you want to split the list into | `-sp=4` | `-split` , `-sp`

## Specific asset property string

a string containging "`_`" seperated values

`*` ? on option means optional ramove the leading "`_`" as well
`*` for visualization color if not using visualization omit color as well
```
<background>_<background color>_<clouds>_<coin color>_<coin back>_<?visualization>_<!visualization color>_<?signature color>

```
### **Examples**

all options
```
a04_m_cl03_m_kim_v1_m_smint

a01_ob_cl02_m_har_v2_g_sgold
```
no visualization
```
a01_g_cl01_s_fgrill_sblack
```
no signature
```
a02_s_cl02_g_fgrill_v1_g
```
no signature or visualization
```
a01_s_cl02_g_bike
```
****

## Preperty Options

### **Color Options**

Value | Color
  --- | ---
 `m`  | Mint
 `ob` | Obsidian
 `rg` | Rose Gold
 `g`  | Gold
 `s`  | Silver

### **Background Options**

Value  | Background
  ---  | ---
 `a01` | Atlanta 1
 `a02` | Atlanta 2
 `a03` | Atlanta 3
 `a04` | Atlanta 4

### **Clouds Options**

Value   | Clouds
  ---   | ---
 `cl01` | Clouds 1
 `cl02` | Clouds 2
 `cl03` | Clouds 3
 `cl04` | Clouds 4

### **Coin Backsides**

Value   | Bumpmap
  ---   | ---
 `grill` | Grill
 `fgrill` | Fat Grill
 `bike` | Bike
 `bre` | Breonna
 `har` | Harriet
 `kim` | Kimmel

### **Signatures**

Value   | Signature
  ---   | ---
 `none` | 
 `swite` | White
 `sblack` | Black
 `sgold` | Gold
 `smint`| Mint

### **Visualizations**

Value   | Visualization
  ---   | ---
 `none` | 
 `v1` | Top and Bottom
 `v2` | Center