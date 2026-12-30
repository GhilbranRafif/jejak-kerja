<?php

namespace App\Domain\Ledger;

use DomainException;

/** Peristiwa ditolak karena isinya tidak masuk akal; pesannya aman ditampilkan ke pengguna. */
final class LedgerException extends DomainException {}
