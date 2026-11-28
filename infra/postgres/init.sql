-- One database per service. Runs once, on first start of an empty postgres volume.
CREATE DATABASE auth_db;
CREATE DATABASE user_db;
CREATE DATABASE notification_db;
CREATE DATABASE project_db;
CREATE DATABASE milestone_db;
CREATE DATABASE approval_db;
CREATE DATABASE payment_db;
