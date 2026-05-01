"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SysModulesModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const sys_modules_service_1 = require("./sys-modules.service");
const sys_modules_controller_1 = require("./sys-modules.controller");
const sys_module_entity_1 = require("./entities/sys-module.entity");
const role_module_entity_1 = require("./entities/role-module.entity");
let SysModulesModule = class SysModulesModule {
};
exports.SysModulesModule = SysModulesModule;
exports.SysModulesModule = SysModulesModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([sys_module_entity_1.SysModule, role_module_entity_1.RoleModule])],
        controllers: [sys_modules_controller_1.SysModulesController],
        providers: [sys_modules_service_1.SysModulesService],
        exports: [sys_modules_service_1.SysModulesService],
    })
], SysModulesModule);
//# sourceMappingURL=sys-modules.module.js.map