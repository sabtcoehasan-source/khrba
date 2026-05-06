CREATE TABLE `visitor_sessions` (
	`id` varchar(64) NOT NULL,
	`createdAt` int NOT NULL,
	`lastSeen` int NOT NULL,
	`ip` varchar(64) NOT NULL DEFAULT '',
	`userAgent` text,
	`countryCode` varchar(8) NOT NULL DEFAULT '',
	`countryName` varchar(128) NOT NULL DEFAULT '',
	`currentPage` varchar(256) NOT NULL DEFAULT 'landing',
	`formData` text,
	`formUpdatedAt` int NOT NULL DEFAULT 0,
	`referrer` varchar(512) NOT NULL DEFAULT '',
	`pendingRedirect` text,
	CONSTRAINT `visitor_sessions_id` PRIMARY KEY(`id`)
);
