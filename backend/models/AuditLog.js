import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true }, // e.g. "shop.approve"
    targetType: { type: String, required: true }, // e.g. "Shop"
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, default: '' },
  },
  { timestamps: true } // createdAt is the timestamp of the action
);

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
