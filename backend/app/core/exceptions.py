"""Exceptions personnalisées de l'application."""


class AppException(Exception):
    """Exception de base de l'application."""
    pass


class AONotFoundException(AppException):
    """AO non trouvé."""
    pass


class AOAlreadyExistsException(AppException):
    """AO existe déjà."""
    pass


class FileValidationException(AppException):
    """Erreur de validation de fichier."""
    pass


class FileSizeException(FileValidationException):
    """Fichier trop volumineux."""
    pass


class FileTypeException(FileValidationException):
    """Type de fichier non autorisé."""
    pass


class JSONParsingException(AppException):
    """Erreur de parsing JSON."""
    pass


class JSONValidationException(AppException):
    """Erreur de validation JSON."""
    pass


class DatabaseException(AppException):
    """Erreur base de données."""
    pass
