import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
describe('Forum API smoke',()=>{let app:INestApplication;beforeAll(async()=>{const m=await Test.createTestingModule({imports:[AppModule]}).compile();app=m.createNestApplication();await app.init();});afterAll(async()=>app.close());it('serves categories',async()=>{await request(app.getHttpServer()).get('/categories').expect(200);});});
