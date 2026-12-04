using UnityEngine;
using UnityEngine.SceneManagement;

[RequireComponent(typeof(Rigidbody2D), typeof(BoxCollider2D))]
public class PlayerController : MonoBehaviour
{
    public float speed = 6f;
    public float jumpVelocity = 10f;
    public LayerMask groundLayers;
    private Rigidbody2D body;
    private BoxCollider2D box;
    private float horizontal;
    private bool jumpRequested;
    private bool won;

    void Awake() { body = GetComponent<Rigidbody2D>(); box = GetComponent<BoxCollider2D>(); }

    void Update()
    {
        if (Input.GetKeyDown(KeyCode.R)) SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        if (won) return;
        horizontal = Input.GetAxisRaw("Horizontal");
        if (Input.GetButtonDown("Jump") && IsGrounded()) jumpRequested = true;
        if (transform.position.y < -8f) SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }

    void FixedUpdate()
    {
        if (won) return;
        body.velocity = new Vector2(horizontal * speed, body.velocity.y);
        if (jumpRequested) { body.velocity = new Vector2(body.velocity.x, jumpVelocity); jumpRequested = false; }
    }

    bool IsGrounded()
    {
        Bounds bounds = box.bounds;
        return Physics2D.BoxCast(bounds.center, new Vector2(bounds.size.x * .9f, bounds.size.y), 0f, Vector2.down, .12f, groundLayers).collider != null;
    }

    void OnTriggerEnter2D(Collider2D other)
    {
        if (other.CompareTag("Finish")) { won = true; body.velocity = Vector2.zero; }
    }

    void OnGUI()
    {
        GUI.Box(new Rect(10, 10, 340, 55), "Move: A/D or arrows   Jump: Space\nRestart: R");
        if (won) GUI.Box(new Rect(Screen.width / 2f - 140, Screen.height / 2f - 35, 280, 70), "You win!\nPress R to play again");
    }
}
