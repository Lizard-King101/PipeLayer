export interface Config {
    port: number,
    type: 'mother' | 'child',
    parent?: string;
    child_name?: string;
    database: DatabaseConfig;
    API_ENDPOINT: string;
    AIRWIRE_ACTIVE_PUBLIC : string;
    AIRWIRE_ACTIVE_PRIVATE : string;
    AES_KEY : string;
}

export interface DatabaseConfig {
    host: string;
    user: string;
    password: string;
    database: string;
}