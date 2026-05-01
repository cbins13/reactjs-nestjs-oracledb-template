import { SysModule } from '../../sys-modules/entities/sys-module.entity';
export declare class ModuleCategory {
    id: number;
    code: string;
    name: string;
    sortOrder: number;
    status: string;
    createdon: Date;
    updatedon: Date;
    modules: SysModule[];
}
