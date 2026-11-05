import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { CONTACT_POLICY, PrismaContactPolicy } from './contact-policy';
import { SignalingGateway } from './signaling.gateway';

@Module({
  imports: [IdentityModule],
  providers: [SignalingGateway, { provide: CONTACT_POLICY, useClass: PrismaContactPolicy }],
})
export class SignalingModule {}
