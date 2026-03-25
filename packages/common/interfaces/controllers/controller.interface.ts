/**
 * 控制器类型定义
 *
 * 表示 NestJS 控制器的基本类型。控制器是处理 HTTP 请求的核心组件，
 * 负责接收请求、调用服务层处理业务逻辑，并返回响应。
 *
 * @remarks
 * 在 NestJS 中，控制器使用 `@Controller()` 装饰器进行标记。
 * 控制器类中的方法使用 HTTP 方法装饰器（如 `@Get()`, `@Post()` 等）来处理特定的请求。
 *
 * 控制器的职责包括：
 * - 接收和解析 HTTP 请求
 * - 验证请求参数
 * - 调用服务层处理业务逻辑
 * - 返回适当的 HTTP 响应
 *
 * @example
 * ```typescript
 * import {
 *   Controller,
 *   Get,
 *   Post,
 *   Body,
 *   Param,
 *   Query,
 * } from '@nestjs/common';
 * import { UsersService } from './users.service';
 * import { CreateUserDto } from './dto/create-user.dto';
 *
 * @Controller('users')
 * export class UsersController {
 *   constructor(private readonly usersService: UsersService) {}
 *
 *   // GET /users
 *   @Get()
 *   findAll(@Query('page') page: number = 1) {
 *     return this.usersService.findAll(page);
 *   }
 *
 *   // GET /users/:id
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // POST /users
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用路由前缀和版本控制
 * @Controller({
 *   path: 'products',
 *   version: '1',
 * })
 * export class ProductsV1Controller {
 *   @Get()
 *   findAll() {
 *     return '产品列表 v1';
 *   }
 * }
 *
 * @Controller({
 *   path: 'products',
 *   version: '2',
 * })
 * export class ProductsV2Controller {
 *   @Get()
 *   findAll() {
 *     return '产品列表 v2，包含更多详细信息';
 *   }
 * }
 * ```
 *
 * @see ControllerMetadata - 控制器元数据接口
 * @publicApi
 */
export type Controller = object;
