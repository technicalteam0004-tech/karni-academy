import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: String,
      default: 'anonymous',
      trim: true,
      maxlength: 64,
    },
    role: {
      type: String,
      enum: ['student', 'teacher', 'system', 'anonymous'],
      default: 'anonymous',
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    targetType: {
      type: String,
      default: '',
      trim: true,
      maxlength: 50,
    },
    targetId: {
      type: String,
      default: '',
      trim: true,
      maxlength: 64,
    },
    ip: {
      type: String,
      default: '',
      trim: true,
      maxlength: 64,
    },
    userAgent: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    outcome: {
      type: String,
      enum: ['success', 'failure', 'blocked'],
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

// Retain audit logs for 180 days via MongoDB TTL index
auditLogSchema.index({ at: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });
auditLogSchema.index({ action: 1, at: -1 });
auditLogSchema.index({ actorId: 1, at: -1 });

// Enforce append-only semantics from application layer (Mongoose 9 promise hook)
const blockMutation = async function () {
  throw new Error('AuditLog records are append-only and cannot be modified or deleted');
};
auditLogSchema.pre('updateOne', blockMutation);
auditLogSchema.pre('updateMany', blockMutation);
auditLogSchema.pre('findOneAndUpdate', blockMutation);
auditLogSchema.pre('deleteOne', blockMutation);
auditLogSchema.pre('deleteMany', blockMutation);
auditLogSchema.pre('findOneAndDelete', blockMutation);

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
