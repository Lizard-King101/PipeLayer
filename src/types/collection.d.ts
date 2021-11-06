export interface CollectionOptions {
    /** EOS name of collection */
    name: string;
    /** Display name of collection */
    display_name: string;
    /** the directory replacement files will be moved to */
    render_directory: string;
    /** file name for after effects project, will look for this file in the render directory */
    ae_project: string;
    /** composistion for rendering */
    composition?: string;
    /** Static files needed for render directory */
    files?: ProjectFile[];
    /** Object of attributes that can be rendered */
    attributes: {
        [key:string]: AttributeOptions;
    };
}

interface AttributeOptions {
    /** internal name of attribute */
    name: string;
    /** Label of attribute for minted NFT */
    label: string;
    /** How the attribute is handled durring rendering 
     * file: moves a file to rendering directory
     * comp: defines composition to render (must have one 'comp' type attribute or define composition for collection)
     * suffix: appends the option to file or comp
    */
    type: 'file' | 'comp' | 'suffix';
    /** dictates the rarity deviation (in options order) from most likely to least likely to be chosen
     *  nullable 'None' option is prepended to the options making it the most likely to be chosen
     *  default is '0' or an even distribution of attribute options.
     */
    standard_deviation?: number;
    /** Order in which attributes are combined omit if type suffix */
    order?: number;
    /** File extension for file type attribute */
    file_extension?: string;
    /** Directory to search for file if attribute type file */
    file_source_directory?: string;
    /** if the destination is a sub folder of the Collection render directory */
    file_destination_directory?: string;
    /** filename in destination to replace do add extension it uses attributes file_sextension argument */
    file_replacement_name?: string;
    /** adds a option to have none of the options */
    nullable?: boolean;
    /** attribute to append "_no${name}" to omit for self*/
    null_attribute?: string;
    /** order of null suffix */
    null_order?: number;
    /** other attribute name for this to suffix on */
    suffix_attribute?: string;
    /** define order in which attribute suffix should be used */
    suffix_order?: number;
    /** options for this attribute */
    options: AttributeOption[];
}

interface AttributeOption {
    /** internal name used for attribute option
     *  this is used for defining hashmap for lookup
     */
    name: string;
    /** Label of attribute option */
    label: string;
}

interface ProjectFile {
    /** Path relative to Collections render directory */
    path: string;
}