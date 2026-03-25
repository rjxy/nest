/**
 * @fileoverview Modules 模块装饰器索引
 *
 * 本文件导出模块相关的装饰器。
 * 模块是 NestJS 应用架构的基础，用于组织代码和管理依赖。
 *
 * 装饰器列表:
 *
 * 1. @Module() - 模块定义装饰器
 *    - 定义模块的元数据（imports, controllers, providers, exports）
 *    - 创建模块的依赖关系图
 *    - 控制提供者的可见性和作用域
 *
 * 2. @Global() - 全局模块装饰器
 *    - 使模块的导出内容在整个应用中可用
 *    - 无需在每个模块中重复导入
 *    - 适用于通用服务（配置、日志、数据库等）
 *
 * 模块系统核心概念:
 * ```
 * ┌─────────────────────────────────────────────────────┐
 * │                    AppModule                        │
 * │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
 * │  │ UsersModule │  │ OrdersModule│  │ AuthModule  │ │
 * │  │  ┌───────┐  │  │  ┌───────┐  │  │  ┌───────┐  │ │
 * │  │  │Service│  │  │  │Service│  │  │  │Service│  │ │
 * │  │  │Control│  │  │  │Control│  │  │  │Control│  │ │
 * │  │  └───────┘  │  │  └───────┘  │  │  └───────┘  │ │
 * │  └─────────────┘  └─────────────┘  └─────────────┘ │
 * │                         │                          │
 * │                 ┌───────┴───────┐                  │
 * │                 │ SharedModule  │ (@Global)        │
 * │                 │  ConfigService│                  │
 * │                 │  LoggerService│                  │
 * │                 └───────────────┘                  │
 * └─────────────────────────────────────────────────────┘
 * ```
 *
 * 模块配置示例:
 * ```typescript
 * @Module({
 *   imports: [DatabaseModule, ConfigModule],  // 导入依赖模块
 *   controllers: [UsersController],           // 声明控制器
 *   providers: [UsersService, UsersRepo],     // 声明提供者
 *   exports: [UsersService],                  // 导出供其他模块使用
 * })
 * export class UsersModule {}
 * ```
 */

// 全局模块装饰器
export * from './global.decorator';

// 模块定义装饰器
export * from './module.decorator';
