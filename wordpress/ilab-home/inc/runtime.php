<?php
/**
 * Runtime of the generated templates (inc/templates.php): the JavaScript behaviour they rely on and
 * the HTML writer of Svelte's server renderer. The markup, hydration comments included, must match
 * Svelte's own output exactly, because the same components take over in the browser.
 *
 * @package Brobobber
 */

defined( 'ABSPATH' ) || defined( 'BB_TEST' ) || exit;

/** JavaScript regular expression. */
class BB_JSRegex {
	/** @var string PCRE pattern. */
	public $pattern;
	/** @var bool Global flag. */
	public $global;

	public function __construct( $source, $flags = '' ) {
		$this->global  = false !== strpos( $flags, 'g' );
		$this->pattern = '~' . str_replace( '~', '\~', $source ) . '~u' . ( false !== strpos( $flags, 'i' ) ? 'i' : '' ) . ( false !== strpos( $flags, 's' ) ? 's' : '' );
	}
}

/** JavaScript Map with text or number keys (ilab-home: the price lists). */
class BB_JSMap {
	/** @var array Values by key. */
	private $data = array();
	/** @var int Number of entries. */
	public $size = 0;

	public function __construct( $pairs = array() ) {
		foreach ( BB_JS::iter( $pairs ) as $p ) {
			$this->set( $p[0], $p[1] ?? null );
		}
	}

	public function set( $k, $v ) {
		$this->data[ $k ] = $v;
		$this->size       = count( $this->data );
		return $this;
	}

	public function get( $k ) {
		return $this->data[ $k ] ?? null;
	}

	public function has( $k ) {
		return array_key_exists( $k, $this->data );
	}
}

/** JavaScript date, as far as the templates need it. */
class BB_JSDate {
	/** @var DateTimeImmutable */
	public $date;

	public function __construct( $value = null ) {
		if ( is_int( $value ) || is_float( $value ) ) {
			// Milliseconds since 1970, read back through the getUTC… methods.
			$this->date = ( new DateTimeImmutable( '@' . (int) floor( $value / 1000 ) ) );
			return;
		}
		try {
			$this->date = new DateTimeImmutable( null === $value ? 'now' : (string) $value, new DateTimeZone( 'Europe/Moscow' ) );
		} catch ( Exception $e ) {
			$this->date = new DateTimeImmutable( 'now' );
		}
	}

	public function getFullYear() {
		return (int) $this->date->format( 'Y' );
	}

	private function utc( $format ) {
		return $this->date->setTimezone( new DateTimeZone( 'UTC' ) )->format( $format );
	}
	public function getUTCDay() {
		return (int) $this->utc( 'w' );
	}
	public function getUTCDate() {
		return (int) $this->utc( 'j' );
	}
	public function getUTCMonth() {
		return (int) $this->utc( 'n' ) - 1;
	}
	public function toISOString() {
		return $this->utc( 'Y-m-d\TH:i:s.v\Z' );
	}

	public function toLocaleDateString( $locale = null, $options = array() ) {
		$months = array( 'января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря' );
		return $this->date->format( 'j' ) . ' ' . $months[ (int) $this->date->format( 'n' ) - 1 ];
	}
}

/** JavaScript semantics. */
class BB_JS {

	/** Code of event handlers never runs on the server; reaching it is a bug in the translation. */
	public static function unsupported( $what ) {
		throw new RuntimeException( 'Not available on the server: ' . $what ); // phpcs:ignore WordPress.Security.EscapeOutput
	}

	/** Truthiness. */
	public static function t( $v ) {
		if ( is_bool( $v ) ) {
			return $v;
		}
		if ( null === $v || '' === $v || 0 === $v || 0.0 === $v ) {
			return false;
		}
		return ! ( is_float( $v ) && is_nan( $v ) );
	}

	/** Number to string and the rest of String(). */
	public static function str( $v ) {
		if ( is_string( $v ) ) {
			return $v;
		}
		if ( null === $v ) {
			return 'undefined';
		}
		if ( is_bool( $v ) ) {
			return $v ? 'true' : 'false';
		}
		if ( is_int( $v ) ) {
			return (string) $v;
		}
		if ( is_float( $v ) ) {
			if ( is_nan( $v ) ) {
				return 'NaN';
			}
			if ( is_infinite( $v ) ) {
				return $v > 0 ? 'Infinity' : '-Infinity';
			}
			if ( floor( $v ) === $v && abs( $v ) < 1e15 ) {
				return (string) (int) $v;
			}
			$old = ini_set( 'serialize_precision', '-1' ); // phpcs:ignore WordPress.PHP.IniSet
			$out = json_encode( $v ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			ini_set( 'serialize_precision', $old ); // phpcs:ignore WordPress.PHP.IniSet
			return $out;
		}
		if ( is_array( $v ) ) {
			return implode(
				',',
				array_map(
					static function ( $x ) {
						return null === $x ? '' : self::str( $x );
					},
					$v
				)
			);
		}
		return '[object Object]';
	}

	public static function num( $v ) {
		if ( is_int( $v ) || is_float( $v ) ) {
			return $v;
		}
		if ( is_bool( $v ) ) {
			return $v ? 1 : 0;
		}
		if ( null === $v ) {
			return NAN;
		}
		if ( is_string( $v ) ) {
			$s = trim( $v );
			return '' === $s ? 0 : ( is_numeric( $s ) ? $s + 0 : NAN );
		}
		return NAN;
	}

	public static function add( $a, $b ) {
		if ( ( is_int( $a ) || is_float( $a ) ) && ( is_int( $b ) || is_float( $b ) ) ) {
			return $a + $b;
		}
		if ( is_string( $a ) || is_string( $b ) || is_array( $a ) || is_array( $b ) ) {
			return self::str( $a ) . self::str( $b );
		}
		return self::num( $a ) + self::num( $b );
	}

	public static function div( $a, $b ) {
		$a = self::num( $a );
		$b = self::num( $b );
		if ( 0 == $b ) { // phpcs:ignore Universal.Operators.StrictComparisons
			return 0 == $a ? NAN : ( $a > 0 ? INF : -INF ); // phpcs:ignore Universal.Operators.StrictComparisons
		}
		return $a / $b;
	}

	public static function mod( $a, $b ) {
		$a = self::num( $a );
		$b = self::num( $b );
		return is_int( $a ) && is_int( $b ) && 0 !== $b ? $a % $b : fmod( $a, $b );
	}

	public static function int32( $v ) {
		$n = self::num( $v );
		if ( is_float( $n ) ) {
			$n = is_finite( $n ) ? (int) fmod( $n, 4294967296 ) : 0;
		}
		$n &= 0xFFFFFFFF;
		return $n >= 0x80000000 ? $n - 0x100000000 : $n;
	}

	public static function ushr( $a, $b ) {
		return ( self::int32( $a ) & 0xFFFFFFFF ) >> ( $b & 31 );
	}

	public static function eq( $a, $b ) {
		if ( ( is_int( $a ) || is_float( $a ) ) && ( is_int( $b ) || is_float( $b ) ) ) {
			return $a == $b; // phpcs:ignore Universal.Operators.StrictComparisons
		}
		return $a === $b;
	}

	public static function type( $v ) {
		if ( null === $v ) {
			return 'undefined';
		}
		if ( is_bool( $v ) ) {
			return 'boolean';
		}
		if ( is_int( $v ) || is_float( $v ) ) {
			return 'number';
		}
		if ( is_string( $v ) ) {
			return 'string';
		}
		return $v instanceof Closure ? 'function' : 'object';
	}

	public static function last( ...$v ) {
		return end( $v );
	}

	/** Property access. */
	public static function get( $o, $k ) {
		if ( is_array( $o ) ) {
			if ( 'length' === $k && ! array_key_exists( 'length', $o ) ) {
				return count( $o );
			}
			if ( 'size' === $k && ! array_key_exists( 'size', $o ) && array_values( $o ) === $o ) {
				return count( $o );
			}
			if ( is_float( $k ) ) {
				$k = (int) $k;
			}
			return $o[ $k ] ?? null;
		}
		if ( is_string( $o ) ) {
			if ( 'length' === $k ) {
				return mb_strlen( $o );
			}
			if ( is_int( $k ) || is_float( $k ) ) {
				$c = mb_substr( $o, (int) $k, 1 );
				return '' === $c ? null : $c;
			}
			return null;
		}
		if ( is_object( $o ) && isset( $o->$k ) ) {
			return $o->$k;
		}
		return null;
	}

	public static function has( $o, $k ) {
		return is_array( $o ) && array_key_exists( $k, $o );
	}

	/** Anything a loop or a spread can walk. */
	public static function iter( $v ) {
		if ( is_array( $v ) ) {
			return array_values( $v );
		}
		return is_string( $v ) ? mb_str_split( $v ) : array();
	}

	public static function spread( $v ) {
		return is_array( $v ) ? $v : array();
	}

	public static function omit( $v, $keys ) {
		return array_diff_key( (array) $v, array_flip( $keys ) );
	}

	public static function set( $v = array() ) {
		$out = array();
		foreach ( self::iter( $v ) as $x ) {
			if ( ! in_array( $x, $out, true ) ) {
				$out[] = $x;
			}
		}
		return $out;
	}

	public static function push( &$list, ...$items ) {
		foreach ( $items as $item ) {
			$list[] = $item;
		}
		return count( $list );
	}

	/** Optional call. */
	public static function opt( $f, $args = array() ) {
		return $f instanceof Closure ? $f( ...$args ) : null;
	}

	/** A built-in used as a value, e.g. filter(Boolean). */
	public static function fn( $name ) {
		return static function ( $v = null ) use ( $name ) {
			return call_user_func( array( 'BB_JS', 'g_' . strtolower( $name ) ), $v );
		};
	}

	public static function g_array( $n = 0 ) {
		return array_fill( 0, max( 0, (int) $n ), null );
	}
	public static function g_boolean( $v = null ) {
		return self::t( $v );
	}
	public static function g_string( $v = '' ) {
		return null === $v ? 'null' : self::str( $v );
	}
	public static function g_number( $v = 0 ) {
		return self::num( $v );
	}
	public static function g_parseint( $v ) {
		return (int) $v;
	}
	public static function g_parsefloat( $v ) {
		return (float) $v;
	}
	public static function g_encodeuricomponent( $v ) {
		return strtr( rawurlencode( self::str( $v ) ), array( '%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')' ) );
	}
	public static function g_symbol( $v = '' ) {
		return '@@' . $v;
	}

	public static function math_round( $v ) {
		$r = floor( self::num( $v ) + 0.5 );
		return is_finite( $r ) ? (int) $r : $r;
	}
	public static function math_floor( $v ) {
		$r = floor( self::num( $v ) );
		return is_finite( $r ) ? (int) $r : $r;
	}
	public static function math_ceil( $v ) {
		return (int) ceil( self::num( $v ) );
	}
	public static function math_abs( $v ) {
		return abs( self::num( $v ) );
	}
	public static function math_min( ...$v ) {
		return $v ? min( array_map( array( 'BB_JS', 'num' ), $v ) ) : INF;
	}
	public static function math_max( ...$v ) {
		return $v ? max( array_map( array( 'BB_JS', 'num' ), $v ) ) : -INF;
	}
	public static function math_sin( $v ) {
		return sin( self::num( $v ) );
	}
	public static function math_cos( $v ) {
		return cos( self::num( $v ) );
	}
	public static function math_sqrt( $v ) {
		return sqrt( self::num( $v ) );
	}
	public static function object_entries( $v ) {
		$out = array();
		foreach ( (array) $v as $k => $x ) {
			$out[] = array( (string) $k, $x );
		}
		return $out;
	}
	public static function object_keys( $v ) {
		return array_map( 'strval', array_keys( (array) $v ) );
	}
	public static function object_values( $v ) {
		return array_values( (array) $v );
	}
	public static function array_isarray( $v ) {
		return is_array( $v );
	}
	public static function array_from( $v, $f = null ) {
		$list = is_array( $v ) && isset( $v['length'] ) && 1 === count( $v ) ? array_fill( 0, max( 0, (int) $v['length'] ), null ) : self::iter( $v );
		if ( ! $f ) {
			return $list;
		}
		$out = array();
		foreach ( $list as $i => $x ) {
			$out[] = $f( $x, $i );
		}
		return $out;
	}

	/** Method call. */
	public static function call( $o, $m, $a = array() ) {
		if ( is_array( $o ) ) {
			if ( isset( $o[ $m ] ) && $o[ $m ] instanceof Closure ) {
				return $o[ $m ]( ...$a );
			}
			return self::array_call( $o, $m, $a );
		}
		if ( is_string( $o ) ) {
			return self::string_call( $o, $m, $a );
		}
		if ( is_int( $o ) || is_float( $o ) ) {
			return self::number_call( $o, $m, $a );
		}
		if ( $o instanceof BB_JSRegex ) {
			if ( 'test' === $m ) {
				return 1 === preg_match( $o->pattern, self::str( $a[0] ) );
			}
			return self::unsupported( 'regex ' . $m );
		}
		if ( is_object( $o ) && method_exists( $o, $m ) ) {
			return $o->$m( ...$a );
		}
		if ( null === $o ) {
			return null;
		}
		return self::unsupported( 'method ' . $m );
	}

	private static function array_call( $o, $m, $a ) {
		$list = array_values( $o );
		$f    = $a[0] ?? null;
		switch ( $m ) {
			case 'map':
				$out = array();
				foreach ( $list as $i => $x ) {
					$out[] = $f( $x, $i, $list );
				}
				return $out;
			case 'flatMap':
				$out = array();
				foreach ( $list as $i => $x ) {
					$r = $f( $x, $i, $list );
					if ( is_array( $r ) ) {
						$out = array_merge( $out, array_values( $r ) );
					} else {
						$out[] = $r;
					}
				}
				return $out;
			case 'flat':
				$out = array();
				foreach ( $list as $x ) {
					$out = array_merge( $out, is_array( $x ) ? array_values( $x ) : array( $x ) );
				}
				return $out;
			case 'filter':
				$out = array();
				foreach ( $list as $i => $x ) {
					if ( self::t( $f( $x, $i, $list ) ) ) {
						$out[] = $x;
					}
				}
				return $out;
			case 'find':
			case 'findIndex':
				foreach ( $list as $i => $x ) {
					if ( self::t( $f( $x, $i, $list ) ) ) {
						return 'find' === $m ? $x : $i;
					}
				}
				return 'find' === $m ? null : -1;
			case 'some':
			case 'every':
				foreach ( $list as $i => $x ) {
					if ( self::t( $f( $x, $i, $list ) ) === ( 'some' === $m ) ) {
						return 'some' === $m;
					}
				}
				return 'every' === $m;
			case 'forEach':
				foreach ( $list as $i => $x ) {
					$f( $x, $i, $list );
				}
				return null;
			case 'reduce':
				$acc   = count( $a ) > 1 ? $a[1] : array_shift( $list );
				$shift = count( $a ) > 1 ? 0 : 1;
				foreach ( $list as $i => $x ) {
					$acc = $f( $acc, $x, $i + $shift );
				}
				return $acc;
			case 'slice':
				$n     = count( $list );
				$start = (int) ( $a[0] ?? 0 );
				$end   = isset( $a[1] ) && is_finite( (float) $a[1] ) ? (int) $a[1] : $n;
				$start = $start < 0 ? max( 0, $n + $start ) : $start;
				$end   = $end < 0 ? $n + $end : $end;
				return array_slice( $list, $start, max( 0, $end - $start ) );
			case 'concat':
				foreach ( $a as $x ) {
					$list = array_merge( $list, is_array( $x ) ? array_values( $x ) : array( $x ) );
				}
				return $list;
			case 'join':
				return implode(
					$a[0] ?? ',',
					array_map(
						static function ( $x ) {
							return null === $x ? '' : self::str( $x );
						},
						$list
					)
				);
			case 'includes':
			case 'has':
				foreach ( $list as $x ) {
					if ( self::eq( $x, $a[0] ) ) {
						return true;
					}
				}
				return false;
			case 'indexOf':
				foreach ( $list as $i => $x ) {
					if ( self::eq( $x, $a[0] ) ) {
						return $i;
					}
				}
				return -1;
			case 'at':
				$i = (int) ( $a[0] ?? 0 );
				return $list[ $i < 0 ? count( $list ) + $i : $i ] ?? null;
			case 'reverse':
				return array_reverse( $list );
			case 'fill':
				return array_fill( 0, count( $list ), $a[0] ?? null );
			case 'keys':
				return array_keys( $list );
			case 'toSorted':
			case 'sort':
				// Stable on every PHP version, like in JavaScript.
				$indexed = array();
				foreach ( $list as $i => $x ) {
					$indexed[] = array( $i, $x );
				}
				usort(
					$indexed,
					static function ( $p, $q ) use ( $f ) {
						$r = $f ? self::num( $f( $p[1], $q[1] ) ) : strcmp( self::str( $p[1] ), self::str( $q[1] ) );
						return 0 == $r ? $p[0] - $q[0] : ( $r < 0 ? -1 : 1 ); // phpcs:ignore Universal.Operators.StrictComparisons
					}
				);
				return array_column( $indexed, 1 );
		}
		return self::unsupported( 'array ' . $m );
	}

	private static function string_call( $o, $m, $a ) {
		switch ( $m ) {
			case 'trim':
				return preg_replace( '~^[\s\x{FEFF}\x{A0}]+|[\s\x{FEFF}\x{A0}]+$~u', '', $o );
			case 'toLowerCase':
				return mb_strtolower( $o );
			case 'toUpperCase':
				return mb_strtoupper( $o );
			case 'startsWith':
				return '' === $a[0] || 0 === strpos( $o, $a[0] );
			case 'endsWith':
				return '' === $a[0] || substr( $o, -strlen( $a[0] ) ) === $a[0];
			case 'includes':
				return '' === $a[0] || false !== strpos( $o, $a[0] );
			case 'indexOf':
				$i = mb_strpos( $o, $a[0] );
				return false === $i ? -1 : $i;
			case 'slice':
				$n     = mb_strlen( $o );
				$start = (int) ( $a[0] ?? 0 );
				$end   = isset( $a[1] ) ? (int) $a[1] : $n;
				$start = $start < 0 ? max( 0, $n + $start ) : $start;
				$end   = $end < 0 ? $n + $end : min( $n, $end );
				return $end > $start ? mb_substr( $o, $start, $end - $start ) : '';
			case 'charAt':
				return mb_substr( $o, (int) ( $a[0] ?? 0 ), 1 );
			case 'charCodeAt':
				$c = mb_substr( $o, (int) ( $a[0] ?? 0 ), 1 );
				return '' === $c ? NAN : mb_ord( $c );
			case 'padStart':
				$n   = (int) $a[0] - mb_strlen( $o );
				$pad = $a[1] ?? ' ';
				return $n > 0 ? mb_substr( str_repeat( $pad, $n ), 0, $n ) . $o : $o;
			case 'repeat':
				return str_repeat( $o, (int) $a[0] );
			case 'split':
				if ( $a[0] instanceof BB_JSRegex ) {
					return preg_split( $a[0]->pattern, $o );
				}
				return '' === $a[0] ? mb_str_split( $o ) : explode( $a[0], $o );
			case 'replace':
			case 'replaceAll':
				if ( $a[0] instanceof BB_JSRegex ) {
					return preg_replace( $a[0]->pattern, preg_replace( '~\$(\d)~', '\\\\$1', $a[1] ), $o, $a[0]->global || 'replaceAll' === $m ? -1 : 1 );
				}
				if ( 'replaceAll' === $m ) {
					return str_replace( $a[0], $a[1], $o );
				}
				$i = strpos( $o, $a[0] );
				return false === $i ? $o : substr_replace( $o, $a[1], $i, strlen( $a[0] ) );
			case 'match':
				if ( $a[0]->global ) {
					return preg_match_all( $a[0]->pattern, $o, $found ) ? $found[0] : null;
				}
				return preg_match( $a[0]->pattern, $o, $found ) ? $found : null;
			case 'localeCompare':
				// Russian alphabetical order: ё sorts with е, case is ignored first.
				$x = str_replace( 'ё', 'е', mb_strtolower( $o ) );
				$y = str_replace( 'ё', 'е', mb_strtolower( self::str( $a[0] ) ) );
				return $x === $y ? strcmp( $o, self::str( $a[0] ) ) <=> 0 : ( $x < $y ? -1 : 1 );
			case 'toString':
				return $o;
		}
		return self::unsupported( 'string ' . $m );
	}

	private static function number_call( $o, $m, $a ) {
		switch ( $m ) {
			case 'toFixed':
				$out = number_format( $o, (int) ( $a[0] ?? 0 ), '.', '' );
				return $o < 0 && 0.0 === (float) $out && '-' !== $out[0] ? '-' . $out : $out;
			case 'toLocaleString':
				// Russian grouping with a no-break space, decimal comma; fraction digits as asked (ilab-home: ratings "4,8").
				$opt = is_array( $a[1] ?? null ) ? $a[1] : array();
				$min = (int) ( $opt['minimumFractionDigits'] ?? 0 );
				$max = (int) ( $opt['maximumFractionDigits'] ?? max( $min, 3 ) );
				$s   = number_format( abs( $o ), $max, ',', "\u{00A0}" );
				if ( $max > $min ) {
					list( $int, $frac ) = array_pad( explode( ',', $s, 2 ), 2, '' );
					$frac               = str_pad( rtrim( $frac, '0' ), $min, '0' );
					$s                  = $int . ( '' !== $frac ? ',' . $frac : '' );
				}
				return ( $o < 0 ? '-' : '' ) . $s;
			case 'toString':
				return self::str( $o );
		}
		return self::unsupported( 'number ' . $m );
	}
}

/** HTML writer. */
class BB_Renderer {
	/** @var string Body HTML. */
	public $out = '';
	/** @var string Head HTML. */
	public $head = '';
	/** @var string Document title. */
	public $title = '';
	/** @var mixed Value of the open select. */
	public $select_value = null;
	/** @var bool Whether output goes to the head. */
	private $in_head = false;
	/** @var int Counter of ids. */
	private $uid = 1;

	public function push( $html ) {
		if ( $html instanceof Closure ) {
			$html = $html();
		}
		if ( $this->in_head ) {
			$this->head .= $html;
		} else {
			$this->out .= $html;
		}
	}

	public function component( $fn ) {
		$fn( $this );
	}

	public function child( $fn ) {
		$fn( $this );
	}

	public function child_block( $fn ) {
		$this->push( '<!--[-->' );
		$fn( $this );
		$this->push( '<!--]-->' );
	}

	public function head( $fn ) {
		$before        = $this->in_head;
		$this->in_head = true;
		$fn( $this );
		$this->in_head = $before;
	}

	public function title( $fn ) {
		$before        = $this->in_head;
		$saved         = $this->head;
		$this->in_head = true;
		$this->head    = '';
		$fn( $this );
		$this->title   = $this->head;
		$this->head    = $saved;
		$this->in_head = $before;
	}

	public function id() {
		return 's' . $this->uid++;
	}

	public function select( $attrs, $fn, $css_hash = null, $classes = null, $styles = null, $flags = 0, $is_rich = false ) {
		$value = $attrs['value'] ?? ( $attrs['defaultValue'] ?? null );
		unset( $attrs['value'], $attrs['defaultValue'] );
		$this->push( '<select' . BB_S::attributes( $attrs, $css_hash, $classes, $styles, $flags ) . '>' );
		$before             = $this->select_value;
		$this->select_value = $value;
		$fn( $this );
		$this->select_value = $before;
		$this->push( ( $is_rich ? '<!>' : '' ) . '</select>' );
	}

	public function option( $attrs, $body, $css_hash = null, $classes = null, $styles = null, $flags = 0, $is_rich = false ) {
		$this->push( '<option' . BB_S::attributes( $attrs, $css_hash, $classes, $styles, $flags ) );
		if ( $body instanceof Closure ) {
			$saved     = $this->out;
			$this->out = '';
			$body( $this );
			$html      = $this->out;
			$this->out = $saved;
			$value     = str_replace( '<!---->', '', $html );
		} else {
			$html  = BB_S::escape( $body );
			$value = $body;
		}
		if ( array_key_exists( 'value', $attrs ) ) {
			$value = $attrs['value'];
		}
		$this->push( ( BB_JS::eq( $value, $this->select_value ) ? ' selected=""' : '' ) . '>' . $html . ( $is_rich ? '<!>' : '' ) . '</option>' );
	}
}

/** Svelte's server helpers. */
class BB_S {
	const BOOLEAN = array( 'allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default', 'disabled', 'formnovalidate', 'indeterminate', 'inert', 'ismap', 'loop', 'multiple', 'muted', 'nomodule', 'novalidate', 'open', 'playsinline', 'readonly', 'required', 'reversed', 'seamless', 'selected', 'webkitdirectory', 'defer', 'disablepictureinpicture', 'disableremoteplayback' );
	const VOID    = array( 'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr' );

	/** Imports the bundle leaves outside: lifecycle functions, which do nothing on the server. */
	public static function import( $source, $name ) {
		if ( isset( $GLOBALS['bb_imports'][ $source ] ) ) {
			return $GLOBALS['bb_imports'][ $source ][ $name ] ?? null;
		}
		return static function () {
			return null;
		};
	}

	public static function escape( $v, $attr = false ) {
		$s = null === $v ? '' : BB_JS::str( $v );
		return $attr ? str_replace( array( '&', '"', '<' ), array( '&amp;', '&quot;', '&lt;' ), $s ) : str_replace( array( '&', '<' ), array( '&amp;', '&lt;' ), $s );
	}

	public static function stringify( $v ) {
		return null === $v ? '' : BB_JS::str( $v );
	}

	public static function attr( $name, $value, $boolean = false ) {
		if ( 'hidden' === $name && 'until-found' !== $value ) {
			$boolean = true;
		}
		if ( null === $value || ( $boolean && ! BB_JS::t( $value ) && '' !== $value ) ) {
			return '';
		}
		return ' ' . $name . ( $boolean ? '=""' : '="' . self::escape( $value, true ) . '"' );
	}

	public static function clsx( $v ) {
		if ( is_string( $v ) ) {
			return $v;
		}
		if ( is_array( $v ) ) {
			$out = array();
			foreach ( $v as $k => $x ) {
				if ( is_int( $k ) ) {
					$x = self::clsx( $x );
					if ( '' !== $x && null !== $x ) {
						$out[] = $x;
					}
				} elseif ( BB_JS::t( $x ) ) {
					$out[] = $k;
				}
			}
			return implode( ' ', $out );
		}
		return BB_JS::t( $v ) && true !== $v ? BB_JS::str( $v ) : '';
	}

	public static function to_class( $value, $hash, $directives ) {
		$class = null === $value ? '' : BB_JS::str( $value );
		if ( $hash ) {
			$class = '' !== $class ? $class . ' ' . $hash : $hash;
		}
		foreach ( (array) $directives as $key => $on ) {
			if ( BB_JS::t( $on ) ) {
				$class = '' !== $class ? $class . ' ' . $key : $key;
			} elseif ( '' !== $class ) {
				// Cuts the class with the space after it, exactly like Svelte.
				$class = preg_replace( '~(^|(?<=\s))' . preg_quote( $key, '~' ) . '(\s|$)~u', '', $class );
			}
		}
		return '' === $class ? null : $class;
	}

	public static function attr_class( $value, $hash = null, $directives = null ) {
		$class = self::to_class( is_array( $value ) ? self::clsx( $value ) : $value, $hash, $directives );
		return null !== $class ? ' class="' . self::escape( $class, true ) . '"' : '';
	}

	public static function attr_style( $value, $directives = null ) {
		$style = null === $value ? null : BB_JS::str( $value );
		if ( $directives ) {
			$out = '';
			if ( null !== $style && '' !== $style ) {
				foreach ( explode( ';', $style ) as $part ) {
					$name = trim( strtok( $part, ':' ) );
					if ( '' !== trim( $part ) && ! array_key_exists( $name, $directives ) ) {
						$out .= ' ' . trim( $part ) . ';';
					}
				}
			}
			foreach ( $directives as $key => $v ) {
				if ( null !== $v && '' !== $v ) {
					$out .= ' ' . $key . ': ' . BB_JS::str( $v ) . ';';
				}
			}
			$style = trim( $out );
		}
		return null !== $style && '' !== $style ? ' style="' . self::escape( $style, true ) . '"' : '';
	}

	public static function attributes( $attrs, $hash = null, $classes = null, $styles = null, $flags = 0 ) {
		if ( ! empty( $attrs['class'] ) ) {
			$attrs['class'] = self::clsx( $attrs['class'] );
		}
		if ( $hash || $classes ) {
			$attrs['class'] = self::to_class( $attrs['class'] ?? null, $hash, $classes );
		}
		$is_html = 0 === ( $flags & 1 );
		$lower   = 0 === ( $flags & 2 );
		$out     = '';
		foreach ( $attrs as $name => $value ) {
			if ( $value instanceof Closure || 0 === strpos( $name, '$$' ) || preg_match( '~[\s\'">/=]~', $name ) ) {
				continue;
			}
			if ( $lower ) {
				$name = strtolower( $name );
			}
			if ( strlen( $name ) > 2 && 0 === stripos( $name, 'on' ) ) {
				continue;
			}
			$out .= self::attr( $name, $value, $is_html && in_array( $name, self::BOOLEAN, true ) );
		}
		return $out;
	}

	public static function spread_props( $list ) {
		$out = array();
		foreach ( $list as $props ) {
			if ( is_array( $props ) ) {
				$out = array_replace( $out, $props );
			}
		}
		return $out;
	}

	public static function ensure_array_like( $v ) {
		return is_array( $v ) ? array_values( $v ) : ( is_string( $v ) && '' !== $v ? mb_str_split( $v ) : array() );
	}

	public static function to_array( $v, $n = null ) {
		return BB_JS::iter( $v );
	}

	public static function fallback( $value, $fallback, $lazy = false ) {
		return null === $value ? ( $lazy ? $fallback() : $fallback ) : $value;
	}

	public static function derived( $fn ) {
		$done  = false;
		$value = null;
		return static function () use ( $fn, &$done, &$value ) {
			if ( ! $done ) {
				$value = $fn();
				$done  = true;
			}
			return $value;
		};
	}

	public static function head( $hash, $renderer, $fn ) {
		$renderer->head(
			static function ( $r ) use ( $hash, $fn ) {
				$r->push( '<!--' . $hash . '-->' );
				$fn( $r );
				$r->push( '<!---->' );
			}
		);
	}

	public static function html( $v ) {
		return '<!---->' . BB_JS::str( $v ?? '' ) . '<!---->';
	}

	public static function props_id( $renderer ) {
		$id = $renderer->id();
		$renderer->push( '<!--$' . $id . '-->' );
		return $id;
	}

	public static function bind_props() {
	}

	public static function element( $renderer, $tag, $attributes = null, $children = null ) {
		$renderer->push( '<!---->' );
		if ( $tag ) {
			$renderer->push( '<' . $tag );
			if ( $attributes ) {
				$attributes();
			}
			$renderer->push( '>' );
			if ( ! in_array( $tag, self::VOID, true ) ) {
				if ( $children ) {
					$children();
				}
				$renderer->push( '<!----></' . $tag . '>' );
			}
		}
		$renderer->push( '<!---->' );
	}
}
