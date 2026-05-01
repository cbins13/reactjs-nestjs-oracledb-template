import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const hashed = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const entity = this.repo.create({
      ...dto,
      password: hashed,
    });
    return this.repo.save(entity);
  }

  findAll(): Promise<User[]> {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findByUsernameWithRoles(username: string): Promise<User | null> {
    return this.repo.findOne({
      where: { username },
      relations: ['userRoles', 'userRoles.role'],
    });
  }

  async findOne(id: number): Promise<User> {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    const patch: UpdateUserDto = { ...dto };
    if (dto.password !== undefined) {
      patch.password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }
    return this.repo.save(Object.assign(user, patch));
  }

  async remove(id: number): Promise<void> {
    await this.repo.remove(await this.findOne(id));
  }
}
