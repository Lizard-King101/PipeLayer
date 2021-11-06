export interface Asset {
    asset_id: string
    schema_name: string
    collection_name: string
    encrypted: number
    minter: string
    ram_payer: string
    immutable_serialized_data: any[] | string
    mutable_serialized_data: any[]
    data?: {
        [key: string]: any
    }
    royalties: any[] | string;
    backed_tokens: any[]
    mint_index: number
    edition_id: number
    owner?: string
    sale?: any
    schema_format: any
    minted?: any
    file?: string;
    metadata?: string;
}