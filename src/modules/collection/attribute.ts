import e from "express";
import { AttributeOption, AttributeOptions } from "../../types/collection";
import { Collection } from "./collection";

export class Attribute {
    name: string;
    label: string;
    type: 'file' | 'comp' | 'suffix';
    order?: number;
    file_extension?: string;
    file_source_directory?: string;
    file_destination_directory?: string;
    file_replacement_name?: string;
    nullable: boolean = false;
    null_attribute?: string;
    null_order?: number;
    suffix_attribute?: string;
    suffix_order?: number;
    standard_deviation: number = 0;
    options: AttributeOption[];

    get permutations() : number {
        let suffixes = Object.values(this.parent.attributes).filter(a => a.type == 'suffix' && a.suffix_attribute == this.name);
        if(this.nullable) {
            if(suffixes.length) {
                let perms = 0;
                for(let suf of suffixes) {
                    if(perms) perms *= suf.permutations
                    else perms = suf.permutations;
                }
                return this.options.length * perms + 1;
            } else {
                return this.options.length + 1;
            }
        } else {
            if(suffixes.length) {
                let perms = 0;
                for(let suf of suffixes) {
                    if(perms) perms *= suf.permutations
                    else perms = suf.permutations;
                }
                return this.options.length * perms;
            } else {
                return this.options.length;
            }
        }
    }

    constructor(private parent: Collection, options: AttributeOptions) {
        this.name = options.name;
        this.label = options.label;
        this.type = options.type;
        this.order = options.order;
        this.file_extension = options.file_extension;
        this.file_source_directory = options.file_source_directory;
        this.null_attribute = options.null_attribute;
        this.null_order = options.null_order;
        this.suffix_attribute = options.suffix_attribute;
        this.suffix_order = options.suffix_order;
        this.options = options.options;
        this.file_destination_directory = options.file_destination_directory;
        this.file_replacement_name = options.file_replacement_name;

        if(options.nullable) this.nullable = options.nullable;
        if(options.standard_deviation) this.standard_deviation = options.standard_deviation;
    }

    
}