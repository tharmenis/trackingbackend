-- Database Setup Script for Realm Registry Table
-- Run this script to create the realms table in your MySQL database

CREATE DATABASE IF NOT EXISTS tracking_backend;

USE tracking_backend;

-- Realm Registry Table
-- This table holds one row per client organization/realm
CREATE TABLE IF NOT EXISTS realms (
    id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    realm_name VARCHAR(255) NOT NULL UNIQUE,
    org_slug VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(255),
    service_account_client_id VARCHAR(255) NOT NULL,
    service_account_secret_enc TEXT NOT NULL,
    enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_realms_realm_name ON realms(realm_name);
CREATE INDEX idx_realms_org_slug ON realms(org_slug);
CREATE INDEX idx_realms_enabled ON realms(enabled);

-- Sample data (optional - remove if not needed)
-- INSERT INTO realms (realm_name, org_slug, display_name, service_account_client_id, service_account_secret_enc) 
-- VALUES ('sample-realm', 'sample-org', 'Sample Organization', 'sample-client-id', 'encrypted-secret-here');