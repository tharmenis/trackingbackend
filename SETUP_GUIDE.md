# Authentication System Setup Guide

## Database Setup

1. **Create the database** (if it doesn't exist):
   ```sql
   CREATE DATABASE tracking_backend;
   ```

2. **Run the database setup script**:
   ```bash
   mysql -u [username] -p tracking_backend < database-setup.sql
   ```

3. **Or manually create the realms table** using the schema from DB_SCHEMA.md

## Environment Configuration

Update your `.env` file with actual values:

```env
OPENREMOTE_URL=https://fms.pcp.com.gr 
OPENREMOTE_REALM=your-realm
CLIENT_ID=your-client-id
CLIENT_SECRET=your-client-secret
PORT=3000
ALARM_POLL_INTERVAL_MS=30000
VEHICLE_CACHE_TTL_MS=1000

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=tracking_backend
DB_USER=your_actual_db_user
DB_PASSWORD=your_actual_db_password

# Master encryption key for service account secrets (should be stored outside database)
MASTER_ENCRYPTION_KEY=your-32-character-encryption-key-here

# Admin token for realm onboarding
ADMIN_REGISTRY_TOKEN=your-admin-token-here
```

## Key Requirements

1. **Database**: MySQL 5.7+ or MariaDB 10.2+
2. **Encryption Key**: 32-character master encryption key for securing service account secrets
3. **Admin Token**: Secure token for realm onboarding endpoint

## Testing the Setup

Once configured, you can test the endpoints:

### Realm Resolution
```bash
curl -X POST http://localhost:3000/auth/resolve-realm \
  -H "Content-Type: application/json" \
  -d '{"orgSlug": "test-org"}'
```

### Admin Realm Onboarding
```bash
curl -X POST http://localhost:3000/admin/realms \
  -H "Authorization: Bearer your-admin-token-here" \
  -H "Content-Type: application/json" \
  -d '{
    "realmName": "test-realm",
    "orgSlug": "test-org",
    "displayName": "Test Organization",
    "serviceAccountClientId": "test-client-id",
    "serviceAccountSecret": "super-secret-value",
    "enabled": true
  }'
```

## Security Notes

1. The `MASTER_ENCRYPTION_KEY` should be stored outside the database (e.g., in environment variables, secrets manager)
2. The `ADMIN_REGISTRY_TOKEN` should be a strong random token
3. All service account secrets are encrypted before storage
4. The realm resolution endpoint is rate-limited to prevent enumeration attacks