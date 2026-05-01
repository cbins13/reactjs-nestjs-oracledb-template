"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModuleCategoriesModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const module_categories_service_1 = require("./module-categories.service");
const module_categories_controller_1 = require("./module-categories.controller");
const module_category_entity_1 = require("./entities/module-category.entity");
let ModuleCategoriesModule = class ModuleCategoriesModule {
};
exports.ModuleCategoriesModule = ModuleCategoriesModule;
exports.ModuleCategoriesModule = ModuleCategoriesModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([module_category_entity_1.ModuleCategory])],
        controllers: [module_categories_controller_1.ModuleCategoriesController],
        providers: [module_categories_service_1.ModuleCategoriesService],
        exports: [module_categories_service_1.ModuleCategoriesService],
    })
], ModuleCategoriesModule);
//# sourceMappingURL=module-categories.module.js.map