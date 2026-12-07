import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { AppModule } from './app.module';
async function bootstrap(){
 const app=await NestFactory.create(AppModule);
 app.use(helmet());
 app.enableCors({origin:(process.env.CORS_ORIGIN||'http://localhost:3000').split(','),credentials:true});
 app.use(rateLimit({windowMs:60_000,max:120,standardHeaders:true,legacyHeaders:false}));
 app.setGlobalPrefix('');
 app.useGlobalPipes();
 await app.listen(Number(process.env.API_PORT)||3001,'0.0.0.0');
}
bootstrap();
